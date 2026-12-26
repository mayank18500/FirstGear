const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { recordAuditLog } = require('./audit.service');
const { withDbRetry } = require('../utils/dbRetry');

const parseDate = (s) => (s ? new Date(`${s}T00:00:00.000Z`) : null);

const getFleetOverview = async () => {
  const [services, fuel, fines, drivingLogs, breakdowns, vehicles] = await Promise.all([
    withDbRetry(() =>
      prisma.vehicleServiceLog.findMany({
        orderBy: { serviceDate: 'desc' },
        take: 30,
        include: { vehicle: { select: { vehicleCode: true, make: true, model: true } } },
      })
    ),
    withDbRetry(() =>
      prisma.fuelLog.findMany({
        orderBy: { fillDate: 'desc' },
        take: 30,
        include: { vehicle: { select: { vehicleCode: true, make: true, model: true } } },
      })
    ),
    withDbRetry(() =>
      prisma.trafficFine.findMany({
        orderBy: { fineDate: 'desc' },
        take: 30,
        include: {
          vehicle: { select: { vehicleCode: true, registrationNumber: true } },
          instructor: {
            select: { employeeCode: true, user: { select: { firstName: true, lastName: true } } },
          },
        },
      })
    ),
    withDbRetry(() =>
      prisma.vehicleDrivingLog.findMany({
        orderBy: { startedAt: 'desc' },
        take: 30,
        include: {
          vehicle: { select: { vehicleCode: true } },
          instructor: {
            select: { employeeCode: true, user: { select: { firstName: true, lastName: true } } },
          },
        },
      })
    ),
    withDbRetry(() =>
      prisma.breakdownReport.findMany({
        orderBy: { reportedAt: 'desc' },
        take: 30,
        include: {
          vehicle: { select: { id: true, vehicleCode: true, registrationNumber: true, vehicleType: true, status: true } },
        },
      })
    ),
    withDbRetry(() =>
      prisma.vehicle.findMany({
        where: { isActive: true },
        select: {
          id: true,
          vehicleCode: true,
          registrationNumber: true,
          insuranceExpiry: true,
          nextServiceDue: true,
          status: true,
        },
      })
    ),
  ]);

  const soonThreshold = Date.now() + 30 * 24 * 60 * 60 * 1000;
  const alerts = [];
  for (const v of vehicles) {
    if (v.insuranceExpiry && v.insuranceExpiry.getTime() <= soonThreshold) {
      alerts.push({
        type: 'INSURANCE',
        vehicleCode: v.vehicleCode,
        dueDate: v.insuranceExpiry,
        expired: v.insuranceExpiry.getTime() < Date.now(),
      });
    }
    if (v.nextServiceDue && v.nextServiceDue.getTime() <= soonThreshold) {
      alerts.push({
        type: 'SERVICE',
        vehicleCode: v.vehicleCode,
        dueDate: v.nextServiceDue,
        expired: v.nextServiceDue.getTime() < Date.now(),
      });
    }
  }

  return {
    services: services.map((s) => ({ ...s, costInr: Number(s.costInr) })),
    fuelLogs: fuel.map((f) => ({ ...f, litres: Number(f.litres), costInr: Number(f.costInr) })),
    fines: fines.map((f) => ({ ...f, amountInr: Number(f.amountInr) })),
    drivingLogs,
    breakdowns,
    alerts,
  };
};

const addServiceLog = async ({ payload, actorId, ipAddress }) => {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: payload.vehicleId } });
  if (!vehicle) throw new AppError('Vehicle not found.', 404, 'VEHICLE_NOT_FOUND');

  const ops = [
    prisma.vehicleServiceLog.create({
      data: {
        vehicleId: vehicle.id,
        serviceDate: parseDate(payload.serviceDate),
        serviceType: payload.serviceType,
        workshop: payload.workshop || null,
        odometerKm: payload.odometerKm,
        costInr: payload.costInr,
        nextServiceDue: parseDate(payload.nextServiceDue),
        notes: payload.notes || null,
      },
    }),
    prisma.vehicle.update({
      where: { id: vehicle.id },
      data: {
        lastServiceDate: parseDate(payload.serviceDate),
        ...(payload.nextServiceDue ? { nextServiceDue: parseDate(payload.nextServiceDue) } : {}),
        odometerKm: Math.max(vehicle.odometerKm, payload.odometerKm),
      },
    }),
  ];

  if (Number(payload.costInr) > 0) {
    ops.push(
      prisma.expense.create({
        data: {
          category: 'SERVICE',
          description: `${vehicle.vehicleCode} service: ${payload.serviceType}`,
          amountInr: payload.costInr,
          expenseDate: parseDate(payload.serviceDate),
          vehicleId: vehicle.id,
          recordedById: actorId,
        },
      })
    );
  }

  const [log] = await prisma.$transaction(ops);
  await recordAuditLog({ actorId, action: 'FLEET_SERVICE_ADD', entityType: 'VehicleServiceLog', entityId: log.id, ipAddress });
  return { ...log, costInr: Number(log.costInr) };
};

const addFuelLog = async ({ payload, actorId, ipAddress }) => {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: payload.vehicleId } });
  if (!vehicle) throw new AppError('Vehicle not found.', 404, 'VEHICLE_NOT_FOUND');

  const [log] = await prisma.$transaction([
    prisma.fuelLog.create({
      data: {
        vehicleId: vehicle.id,
        fillDate: parseDate(payload.fillDate),
        litres: payload.litres,
        costInr: payload.costInr,
        odometerKm: payload.odometerKm,
        station: payload.station || null,
      },
    }),
    prisma.vehicle.update({
      where: { id: vehicle.id },
      data: { odometerKm: Math.max(vehicle.odometerKm, payload.odometerKm) },
    }),
    prisma.expense.create({
      data: {
        category: 'FUEL',
        description: `${vehicle.vehicleCode} fuel (${payload.litres}L)`,
        amountInr: payload.costInr,
        expenseDate: parseDate(payload.fillDate),
        vehicleId: vehicle.id,
        recordedById: actorId,
      },
    }),
  ]);

  await recordAuditLog({ actorId, action: 'FLEET_FUEL_ADD', entityType: 'FuelLog', entityId: log.id, ipAddress });
  return { ...log, litres: Number(log.litres), costInr: Number(log.costInr) };
};

const addFine = async ({ payload, actorId, ipAddress }) => {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: payload.vehicleId } });
  if (!vehicle) throw new AppError('Vehicle not found.', 404, 'VEHICLE_NOT_FOUND');

  const fine = await prisma.trafficFine.create({
    data: {
      vehicleId: vehicle.id,
      instructorId: payload.instructorId || null,
      challanNumber: payload.challanNumber || null,
      fineDate: parseDate(payload.fineDate),
      violation: payload.violation,
      amountInr: payload.amountInr,
      status: payload.status,
      paidAt: payload.status === 'PAID' ? new Date() : null,
      notes: payload.notes || null,
    },
  });

  if (payload.status === 'PAID') {
    await prisma.expense.create({
      data: {
        category: 'FINE',
        description: `${vehicle.vehicleCode} traffic fine: ${payload.violation}`,
        amountInr: payload.amountInr,
        expenseDate: parseDate(payload.fineDate),
        vehicleId: vehicle.id,
        recordedById: actorId,
      },
    });
  }

  await recordAuditLog({ actorId, action: 'FLEET_FINE_ADD', entityType: 'TrafficFine', entityId: fine.id, ipAddress });
  return { ...fine, amountInr: Number(fine.amountInr) };
};

const updateFineStatus = async ({ id, status, actorId, ipAddress }) => {
  const existing = await prisma.trafficFine.findUnique({
    where: { id },
    include: { vehicle: true },
  });
  if (!existing) throw new AppError('Traffic fine not found.', 404, 'FINE_NOT_FOUND');

  const updated = await prisma.trafficFine.update({
    where: { id },
    data: { status, paidAt: status === 'PAID' ? new Date() : null },
  });

  if (status === 'PAID' && existing.status !== 'PAID') {
    await prisma.expense.create({
      data: {
        category: 'FINE',
        description: `${existing.vehicle.vehicleCode} traffic fine paid: ${existing.violation}`,
        amountInr: existing.amountInr,
        expenseDate: new Date(),
        vehicleId: existing.vehicleId,
        recordedById: actorId,
      },
    });
  }

  await recordAuditLog({ actorId, action: 'FLEET_FINE_STATUS', entityType: 'TrafficFine', entityId: id, metadata: { status }, ipAddress });
  return { ...updated, amountInr: Number(updated.amountInr) };
};

const addDrivingLog = async ({ payload, actorId, ipAddress }) => {
  const log = await prisma.vehicleDrivingLog.create({
    data: {
      vehicleId: payload.vehicleId,
      instructorId: payload.instructorId,
      startedAt: new Date(payload.startedAt),
      endedAt: payload.endedAt ? new Date(payload.endedAt) : null,
      startOdometer: payload.startOdometer,
      endOdometer: payload.endOdometer ?? null,
      purpose: payload.purpose || null,
    },
  });
  await recordAuditLog({ actorId, action: 'FLEET_DRIVING_LOG', entityType: 'VehicleDrivingLog', entityId: log.id, ipAddress });
  return log;
};

const reportBreakdown = async ({ payload, actorId, ipAddress }) => {
  const vehicle = await prisma.vehicle.findUnique({ where: { id: payload.vehicleId } });
  if (!vehicle) throw new AppError('Vehicle not found.', 404, 'VEHICLE_NOT_FOUND');

  const [report] = await prisma.$transaction([
    prisma.breakdownReport.create({
      data: {
        vehicleId: vehicle.id,
        reportedById: actorId,
        location: payload.location || null,
        description: payload.description,
        severity: payload.severity,
        status: 'OPEN',
      },
      include: {
        vehicle: { select: { vehicleCode: true, registrationNumber: true, vehicleType: true } },
      },
    }),
    prisma.vehicle.update({
      where: { id: vehicle.id },
      data: { status: 'BREAKDOWN' },
    }),
  ]);

  await recordAuditLog({
    actorId,
    action: 'FLEET_BREAKDOWN_REPORT',
    entityType: 'BreakdownReport',
    entityId: report.id,
    metadata: { vehicleCode: vehicle.vehicleCode, severity: report.severity },
    ipAddress,
  });

  return report;
};

// Finds all upcoming lessons on the broken-down vehicle and reassigns to free matching vehicles
const reassignBreakdownLessons = async ({ breakdownId, actorId, ipAddress }) => {
  const report = await prisma.breakdownReport.findUnique({
    where: { id: breakdownId },
    include: { vehicle: true },
  });
  if (!report) throw new AppError('Breakdown report not found.', 404, 'BREAKDOWN_NOT_FOUND');

  const upcomingLessons = await prisma.lesson.findMany({
    where: {
      vehicleId: report.vehicleId,
      status: { in: ['SCHEDULED', 'RESCHEDULED'] },
      scheduledStart: { gt: new Date() },
    },
    orderBy: { scheduledStart: 'asc' },
  });

  const candidates = await prisma.vehicle.findMany({
    where: {
      id: { not: report.vehicleId },
      vehicleType: report.vehicle.vehicleType,
      isActive: true,
      status: 'AVAILABLE',
    },
  });

  const reassigned = [];
  const skipped = [];

  for (const lesson of upcomingLessons) {
    // Find conflicting vehicles in this exact lesson slot
    const busy = await prisma.lesson.findMany({
      where: {
        id: { not: lesson.id },
        status: { in: ['SCHEDULED', 'RESCHEDULED', 'COMPLETED'] },
        scheduledStart: { lt: lesson.scheduledEnd },
        scheduledEnd: { gt: lesson.scheduledStart },
      },
      select: { vehicleId: true },
    });
    const busyIds = new Set(busy.map((b) => b.vehicleId));
    const replacement = candidates.find((v) => !busyIds.has(v.id));

    if (!replacement) {
      skipped.push({ lessonCode: lesson.lessonCode, reason: 'No available replacement vehicle' });
      continue;
    }

    await prisma.lesson.update({
      where: { id: lesson.id },
      data: { vehicleId: replacement.id },
    });

    reassigned.push({
      lessonCode: lesson.lessonCode,
      fromVehicle: report.vehicle.vehicleCode,
      toVehicle: replacement.vehicleCode,
    });
  }

  await prisma.breakdownReport.update({
    where: { id: report.id },
    data: { reassignedCount: { increment: reassigned.length } },
  });

  await recordAuditLog({
    actorId,
    action: 'FLEET_BREAKDOWN_REASSIGN',
    entityType: 'BreakdownReport',
    entityId: report.id,
    metadata: { reassigned: reassigned.length, skipped: skipped.length },
    ipAddress,
  });

  return {
    totalImpacted: upcomingLessons.length,
    reassigned,
    skipped,
  };
};

const resolveBreakdown = async ({ breakdownId, payload, actorId, ipAddress }) => {
  const report = await prisma.breakdownReport.findUnique({ where: { id: breakdownId } });
  if (!report) throw new AppError('Breakdown report not found.', 404, 'BREAKDOWN_NOT_FOUND');

  const ops = [
    prisma.breakdownReport.update({
      where: { id: report.id },
      data: {
        status: payload.status,
        resolutionNotes: payload.resolutionNotes || null,
        resolvedAt: payload.status === 'RESOLVED' ? new Date() : null,
      },
    }),
  ];

  if (payload.status === 'RESOLVED') {
    ops.push(
      prisma.vehicle.update({
        where: { id: report.vehicleId },
        data: { status: 'AVAILABLE' },
      })
    );
  }

  const [updated] = await prisma.$transaction(ops);
  await recordAuditLog({
    actorId,
    action: 'FLEET_BREAKDOWN_RESOLVE',
    entityType: 'BreakdownReport',
    entityId: updated.id,
    metadata: { status: updated.status },
    ipAddress,
  });
  return updated;
};

module.exports = {
  getFleetOverview,
  addServiceLog,
  addFuelLog,
  addFine,
  updateFineStatus,
  addDrivingLog,
  reportBreakdown,
  reassignBreakdownLessons,
  resolveBreakdown,
};
