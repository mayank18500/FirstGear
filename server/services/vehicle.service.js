const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { recordAuditLog } = require('./audit.service');

const VEHICLE_SELECT = {
  id: true,
  vehicleCode: true,
  registrationNumber: true,
  vehicleType: true,
  make: true,
  model: true,
  year: true,
  color: true,
  transmission: true,
  hasDualControl: true,
  fuelType: true,
  status: true,
  insuranceExpiry: true,
  lastServiceDate: true,
  nextServiceDue: true,
  odometerKm: true,
  notes: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: { lessons: true },
  },
};

const formatVehicle = (v) => ({
  ...v,
  lessonCount: v._count?.lessons ?? 0,
  _count: undefined,
});

const parseDate = (s) => (s ? new Date(`${s}T00:00:00.000Z`) : null);

const listVehicles = async ({ search, vehicleType, status, includeInactive }) => {
  const where = {};
  if (includeInactive !== 'true') where.isActive = true;
  if (vehicleType) where.vehicleType = vehicleType;
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { vehicleCode: { contains: search, mode: 'insensitive' } },
      { registrationNumber: { contains: search, mode: 'insensitive' } },
      { make: { contains: search, mode: 'insensitive' } },
      { model: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, grouped] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      select: VEHICLE_SELECT,
      orderBy: [{ vehicleType: 'asc' }, { vehicleCode: 'asc' }],
    }),
    prisma.vehicle.groupBy({
      by: ['vehicleType', 'status'],
      where: { isActive: true },
      _count: { _all: true },
    }),
  ]);

  const summary = {
    totalCars: 0,
    totalScooters: 0,
    availableCars: 0,
    availableScooters: 0,
  };

  for (const row of grouped) {
    if (row.vehicleType === 'CAR') {
      summary.totalCars += row._count._all;
      if (row.status === 'AVAILABLE') summary.availableCars += row._count._all;
    } else {
      summary.totalScooters += row._count._all;
      if (row.status === 'AVAILABLE') summary.availableScooters += row._count._all;
    }
  }

  return {
    items: items.map(formatVehicle),
    summary,
  };
};

const createVehicle = async ({ payload, actorId, ipAddress }) => {
  const vehicle = await prisma.vehicle.create({
    data: {
      vehicleCode: payload.vehicleCode,
      registrationNumber: payload.registrationNumber,
      vehicleType: payload.vehicleType,
      make: payload.make,
      model: payload.model,
      year: payload.year ?? null,
      color: payload.color || null,
      transmission: payload.transmission,
      hasDualControl: Boolean(payload.hasDualControl),
      fuelType: payload.fuelType,
      status: payload.status,
      insuranceExpiry: parseDate(payload.insuranceExpiry),
      lastServiceDate: parseDate(payload.lastServiceDate),
      nextServiceDue: parseDate(payload.nextServiceDue),
      odometerKm: payload.odometerKm ?? 0,
      notes: payload.notes || null,
      isActive: true,
    },
    select: VEHICLE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'VEHICLE_CREATE',
    entityType: 'Vehicle',
    entityId: vehicle.id,
    metadata: { vehicleCode: vehicle.vehicleCode, registrationNumber: vehicle.registrationNumber },
    ipAddress,
  });

  return formatVehicle(vehicle);
};

const updateVehicle = async ({ id, payload, actorId, ipAddress }) => {
  const existing = await prisma.vehicle.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Vehicle not found.', 404, 'VEHICLE_NOT_FOUND');
  }

  const vehicle = await prisma.vehicle.update({
    where: { id },
    data: {
      ...(payload.registrationNumber !== undefined
        ? { registrationNumber: payload.registrationNumber }
        : {}),
      ...(payload.vehicleType !== undefined ? { vehicleType: payload.vehicleType } : {}),
      ...(payload.make !== undefined ? { make: payload.make } : {}),
      ...(payload.model !== undefined ? { model: payload.model } : {}),
      ...(payload.year !== undefined ? { year: payload.year } : {}),
      ...(payload.color !== undefined ? { color: payload.color || null } : {}),
      ...(payload.transmission !== undefined ? { transmission: payload.transmission } : {}),
      ...(payload.hasDualControl !== undefined ? { hasDualControl: payload.hasDualControl } : {}),
      ...(payload.fuelType !== undefined ? { fuelType: payload.fuelType } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.insuranceExpiry !== undefined
        ? { insuranceExpiry: parseDate(payload.insuranceExpiry) }
        : {}),
      ...(payload.lastServiceDate !== undefined
        ? { lastServiceDate: parseDate(payload.lastServiceDate) }
        : {}),
      ...(payload.nextServiceDue !== undefined
        ? { nextServiceDue: parseDate(payload.nextServiceDue) }
        : {}),
      ...(payload.odometerKm !== undefined ? { odometerKm: payload.odometerKm } : {}),
      ...(payload.notes !== undefined ? { notes: payload.notes || null } : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
    },
    select: VEHICLE_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'VEHICLE_UPDATE',
    entityType: 'Vehicle',
    entityId: vehicle.id,
    metadata: { status: vehicle.status, isActive: vehicle.isActive },
    ipAddress,
  });

  return formatVehicle(vehicle);
};

module.exports = {
  listVehicles,
  createVehicle,
  updateVehicle,
};
