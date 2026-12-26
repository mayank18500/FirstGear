const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { generateCode } = require('../utils/codes');
const {
  getDayBoundsUtc,
  isLateCancellation,
  isWithinInstructorShift,
  isWithinOperatingHours,
  resolveLessonDurationMinutes,
  resolveRequiredVehicleType,
} = require('../utils/schedule');
const { recordAuditLog } = require('./audit.service');

const ACTIVE_LESSON_STATUSES = ['SCHEDULED', 'RESCHEDULED', 'COMPLETED'];

const LESSON_SELECT = {
  id: true,
  lessonCode: true,
  scheduledStart: true,
  scheduledEnd: true,
  durationMinutes: true,
  status: true,
  homePickup: true,
  pickupAddress: true,
  womanInstructorRequested: true,
  creditConsumed: true,
  cancelledAt: true,
  cancelReason: true,
  completedAt: true,
  notes: true,
  createdAt: true,
  enrollment: {
    select: {
      id: true,
      enrollmentCode: true,
      lessonsTotal: true,
      lessonsUsed: true,
      course: {
        select: {
          id: true,
          code: true,
          name: true,
          vehicleCategory: true,
          isPerLesson: true,
        },
      },
    },
  },
  learner: {
    select: {
      id: true,
      learnerCode: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          phone: true,
        },
      },
    },
  },
  instructor: {
    select: {
      id: true,
      employeeCode: true,
      gender: true,
      shiftStart: true,
      shiftEnd: true,
      user: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
        },
      },
    },
  },
  vehicle: {
    select: {
      id: true,
      vehicleCode: true,
      registrationNumber: true,
      vehicleType: true,
      make: true,
      model: true,
    },
  },
};

const formatLesson = (lesson) => ({
  ...lesson,
  learner: lesson.learner
    ? {
        id: lesson.learner.id,
        learnerCode: lesson.learner.learnerCode,
        fullName: `${lesson.learner.user.firstName} ${lesson.learner.user.lastName}`.trim(),
        phone: lesson.learner.user.phone,
        userId: lesson.learner.user.id,
      }
    : null,
  instructor: lesson.instructor
    ? {
        id: lesson.instructor.id,
        employeeCode: lesson.instructor.employeeCode,
        gender: lesson.instructor.gender,
        shiftStart: lesson.instructor.shiftStart,
        shiftEnd: lesson.instructor.shiftEnd,
        fullName: `${lesson.instructor.user.firstName} ${lesson.instructor.user.lastName}`.trim(),
        userId: lesson.instructor.user.id,
      }
    : null,
});

const categoryMatches = (instructorCategory, requiredVehicleType) => {
  if (instructorCategory === 'BOTH') return true;
  if (requiredVehicleType === 'SCOOTER') return instructorCategory === 'TWO_WHEELER';
  return instructorCategory === 'FOUR_WHEELER';
};

const findAvailableResources = async ({
  scheduledStart,
  durationMinutes,
  vehicleType,
  womanInstructorOnly = false,
  excludeLessonId = null,
}) => {
  const start = new Date(scheduledStart);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  if (!isWithinOperatingHours(start, end)) {
    throw new AppError(
      'Lessons can only be scheduled between 06:00 AM and 08:00 PM (IST).',
      400,
      'OUTSIDE_OPERATING_HOURS'
    );
  }

  const allowedInstructorCategories =
    vehicleType === 'SCOOTER' ? ['TWO_WHEELER', 'BOTH'] : ['FOUR_WHEELER', 'BOTH'];

  const [instructors, vehicles, overlappingLessons] = await Promise.all([
    prisma.instructor.findMany({
      where: {
        isActive: true,
        vehicleCategory: { in: allowedInstructorCategories },
        ...(womanInstructorOnly ? { gender: 'FEMALE' } : {}),
      },
      include: {
        user: { select: { firstName: true, lastName: true } },
      },
    }),
    prisma.vehicle.findMany({
      where: {
        isActive: true,
        status: 'AVAILABLE',
        vehicleType,
      },
    }),
    prisma.lesson.findMany({
      where: {
        status: { in: ACTIVE_LESSON_STATUSES },
        ...(excludeLessonId ? { id: { not: excludeLessonId } } : {}),
        scheduledStart: { lt: end },
        scheduledEnd: { gt: start },
      },
      select: { instructorId: true, vehicleId: true },
    }),
  ]);

  const busyInstructors = new Set(overlappingLessons.map((l) => l.instructorId));
  const busyVehicles = new Set(overlappingLessons.map((l) => l.vehicleId));

  const availableInstructors = instructors
    .filter(
      (ins) =>
        !busyInstructors.has(ins.id) &&
        isWithinInstructorShift(start, end, ins.shiftStart, ins.shiftEnd)
    )
    .map((ins) => ({
      id: ins.id,
      employeeCode: ins.employeeCode,
      fullName: `${ins.user.firstName} ${ins.user.lastName}`.trim(),
      gender: ins.gender,
      vehicleCategory: ins.vehicleCategory,
      shiftStart: ins.shiftStart,
      shiftEnd: ins.shiftEnd,
    }));

  const availableVehicles = vehicles
    .filter((v) => !busyVehicles.has(v.id))
    .map((v) => ({
      id: v.id,
      vehicleCode: v.vehicleCode,
      registrationNumber: v.registrationNumber,
      vehicleType: v.vehicleType,
      make: v.make,
      model: v.model,
      transmission: v.transmission,
      hasDualControl: v.hasDualControl,
    }));

  return {
    scheduledStart: start.toISOString(),
    scheduledEnd: end.toISOString(),
    durationMinutes,
    vehicleType,
    availableInstructors,
    availableVehicles,
  };
};

const listLessons = async ({ page = 1, limit = 20, status, instructorId, vehicleId, learnerId, date, requester }) => {
  const where = {};
  const role = requester.role.name;

  if (role === 'LEARNER') {
    if (!requester.learner?.id) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    }
    where.learnerId = requester.learner.id;
  } else if (role === 'INSTRUCTOR') {
    if (!requester.instructor?.id) {
      return { items: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    }
    where.instructorId = requester.instructor.id;
  } else {
    if (learnerId) where.learnerId = learnerId;
    if (instructorId) where.instructorId = instructorId;
  }

  if (vehicleId) where.vehicleId = vehicleId;
  if (status) where.status = status;
  if (date) {
    const { start, end } = getDayBoundsUtc(date);
    where.scheduledStart = { gte: start, lte: end };
  }

  const skip = (page - 1) * limit;

  const [total, items] = await Promise.all([
    prisma.lesson.count({ where }),
    prisma.lesson.findMany({
      where,
      select: LESSON_SELECT,
      orderBy: { scheduledStart: 'asc' },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: items.map(formatLesson),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const bookLesson = async ({ payload, requester, ipAddress }) => {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: payload.enrollmentId },
    include: {
      course: true,
      learner: { include: { user: true } },
    },
  });

  if (!enrollment) {
    throw new AppError('Enrollment not found.', 404, 'ENROLLMENT_NOT_FOUND');
  }
  if (enrollment.status !== 'ACTIVE') {
    throw new AppError('Only active enrollments can book lessons.', 400, 'ENROLLMENT_INACTIVE');
  }

  const role = requester.role.name;
  if (role === 'LEARNER' && enrollment.learner.userId !== requester.id) {
    throw new AppError('You can only book lessons for your own enrollment.', 403, 'FORBIDDEN');
  }

  // Enforce credit balance for fixed packages (Refresher is billed per lesson)
  if (!enrollment.course.isPerLesson && enrollment.lessonsUsed >= enrollment.lessonsTotal) {
    throw new AppError(
      'All lesson credits for this enrollment have been used.',
      400,
      'NO_CREDITS_LEFT'
    );
  }

  const durationMinutes = resolveLessonDurationMinutes(enrollment.course);
  const vehicleType = resolveRequiredVehicleType(enrollment.course);
  const start = new Date(payload.scheduledStart);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  if (start <= new Date()) {
    throw new AppError('Lesson start time must be in the future.', 400, 'PAST_SLOT');
  }

  if (!isWithinOperatingHours(start, end)) {
    throw new AppError(
      'Lessons operate strictly between 06:00 AM and 08:00 PM (IST).',
      400,
      'OUTSIDE_OPERATING_HOURS'
    );
  }

  const womanInstructorRequested =
    payload.womanInstructorRequested ?? enrollment.prefersWomanInstructor;
  const homePickup =
    enrollment.course.includesHomePickup &&
    (payload.homePickup ?? enrollment.prefersHomePickup);
  const pickupAddress = homePickup
    ? payload.pickupAddress || enrollment.learner.pickupAddress || null
    : null;

  // Determine instructor & vehicle (auto-assign if omitted)
  let instructorId = payload.instructorId || '';
  let vehicleId = payload.vehicleId || '';

  if (!instructorId || !vehicleId) {
    const avail = await findAvailableResources({
      scheduledStart: start.toISOString(),
      durationMinutes,
      vehicleType,
      womanInstructorOnly: womanInstructorRequested,
    });

    if (!instructorId) {
      if (avail.availableInstructors.length === 0) {
        throw new AppError(
          womanInstructorRequested
            ? 'No woman instructor is available for this slot. Try another time.'
            : 'No instructor is available for this slot. Try another time.',
          409,
          'NO_INSTRUCTOR_AVAILABLE'
        );
      }
      instructorId = avail.availableInstructors[0].id;
    }

    if (!vehicleId) {
      if (avail.availableVehicles.length === 0) {
        throw new AppError(
          `No ${vehicleType.toLowerCase()} is available for this slot.`,
          409,
          'NO_VEHICLE_AVAILABLE'
        );
      }
      vehicleId = avail.availableVehicles[0].id;
    }
  }

  // Validate explicitly chosen instructor & vehicle
  const [instructor, vehicle] = await Promise.all([
    prisma.instructor.findUnique({ where: { id: instructorId }, include: { user: true } }),
    prisma.vehicle.findUnique({ where: { id: vehicleId } }),
  ]);

  if (!instructor || !instructor.isActive) {
    throw new AppError('Selected instructor is not active.', 400, 'INVALID_INSTRUCTOR');
  }
  if (!categoryMatches(instructor.vehicleCategory, vehicleType)) {
    throw new AppError(
      `Selected instructor is not assigned to ${vehicleType.toLowerCase()} courses.`,
      400,
      'INSTRUCTOR_CATEGORY_MISMATCH'
    );
  }
  if (!isWithinInstructorShift(start, end, instructor.shiftStart, instructor.shiftEnd)) {
    throw new AppError(
      `Selected time falls outside the instructor's shift (${instructor.shiftStart}–${instructor.shiftEnd}).`,
      400,
      'OUTSIDE_INSTRUCTOR_SHIFT'
    );
  }
  if (womanInstructorRequested && instructor.gender !== 'FEMALE' && role === 'LEARNER') {
    throw new AppError(
      'Selected instructor does not match the woman-instructor preference.',
      400,
      'INSTRUCTOR_PREFERENCE_MISMATCH'
    );
  }

  if (!vehicle || !vehicle.isActive || vehicle.status !== 'AVAILABLE') {
    throw new AppError('Selected vehicle is not available for booking.', 400, 'VEHICLE_UNAVAILABLE');
  }
  if (vehicle.vehicleType !== vehicleType) {
    throw new AppError(
      `Course requires a ${vehicleType.toLowerCase()}.`,
      400,
      'VEHICLE_TYPE_MISMATCH'
    );
  }

  // Pre-check overlap (database btree_gist EXCLUDE constraint also enforces atomically)
  const conflict = await prisma.lesson.findFirst({
    where: {
      status: { in: ACTIVE_LESSON_STATUSES },
      scheduledStart: { lt: end },
      scheduledEnd: { gt: start },
      OR: [{ instructorId }, { vehicleId }],
    },
    select: { instructorId: true, vehicleId: true },
  });
  if (conflict) {
    throw new AppError(
      conflict.instructorId === instructorId
        ? 'This instructor already has a lesson overlapping the selected time slot.'
        : 'This vehicle is already booked during the selected time slot.',
      409,
      'SLOT_CONFLICT'
    );
  }

  // Reminder 2 hours before lesson (or now if booked < 2h ahead)
  const reminderTime = new Date(Math.max(Date.now(), start.getTime() - 2 * 60 * 60 * 1000));
  const lessonCode = generateCode('LSN');

  // Atomic nested write: Lesson + BookingReminders for learner & instructor
  const lesson = await prisma.lesson.create({
    data: {
      lessonCode,
      enrollmentId: enrollment.id,
      learnerId: enrollment.learnerId,
      instructorId,
      vehicleId,
      scheduledStart: start,
      scheduledEnd: end,
      durationMinutes,
      status: 'SCHEDULED',
      homePickup,
      pickupAddress,
      womanInstructorRequested,
      creditConsumed: false,
      notes: payload.notes || null,
      reminders: {
        create: [
          {
            recipientUserId: enrollment.learner.userId,
            channel: 'IN_APP',
            scheduledFor: reminderTime,
            message: `Reminder: Your ${enrollment.course.name} lesson (${lessonCode}) with ${instructor.user.firstName} starts soon.`,
          },
          {
            recipientUserId: instructor.userId,
            channel: 'IN_APP',
            scheduledFor: reminderTime,
            message: `Reminder: Upcoming lesson (${lessonCode}) with ${enrollment.learner.user.firstName} in ${vehicle.vehicleCode}.`,
          },
        ],
      },
    },
    select: LESSON_SELECT,
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'LESSON_BOOK',
    entityType: 'Lesson',
    entityId: lesson.id,
    metadata: { lessonCode, instructorId, vehicleId, durationMinutes },
    ipAddress,
  });

  return formatLesson(lesson);
};

const rescheduleLesson = async ({ lessonId, payload, requester, ipAddress }) => {
  const existing = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      enrollment: { include: { course: true } },
      learner: true,
    },
  });

  if (!existing) {
    throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
  }
  if (!['SCHEDULED', 'RESCHEDULED'].includes(existing.status)) {
    throw new AppError('Only upcoming scheduled lessons can be rescheduled.', 400, 'CANNOT_RESCHEDULE');
  }

  const role = requester.role.name;
  if (role === 'LEARNER' && existing.learner.userId !== requester.id) {
    throw new AppError('You can only reschedule your own lessons.', 403, 'FORBIDDEN');
  }

  const newStart = new Date(payload.scheduledStart);
  const newEnd = new Date(newStart.getTime() + existing.durationMinutes * 60 * 1000);

  if (newStart <= new Date()) {
    throw new AppError('New lesson time must be in the future.', 400, 'PAST_SLOT');
  }
  if (!isWithinOperatingHours(newStart, newEnd)) {
    throw new AppError(
      'Lessons operate strictly between 06:00 AM and 08:00 PM (IST).',
      400,
      'OUTSIDE_OPERATING_HOURS'
    );
  }

  const instructorId = payload.instructorId || existing.instructorId;
  const vehicleId = payload.vehicleId || existing.vehicleId;

  const [instructor, vehicle] = await Promise.all([
    prisma.instructor.findUnique({ where: { id: instructorId } }),
    prisma.vehicle.findUnique({ where: { id: vehicleId } }),
  ]);

  if (!instructor || !instructor.isActive) {
    throw new AppError('Selected instructor is not active.', 400, 'INVALID_INSTRUCTOR');
  }
  if (!isWithinInstructorShift(newStart, newEnd, instructor.shiftStart, instructor.shiftEnd)) {
    throw new AppError(
      `New time falls outside instructor shift (${instructor.shiftStart}–${instructor.shiftEnd}).`,
      400,
      'OUTSIDE_INSTRUCTOR_SHIFT'
    );
  }
  if (!vehicle || !vehicle.isActive || vehicle.status !== 'AVAILABLE') {
    throw new AppError('Selected vehicle is not available.', 400, 'VEHICLE_UNAVAILABLE');
  }

  const updated = await prisma.lesson.update({
    where: { id: existing.id },
    data: {
      scheduledStart: newStart,
      scheduledEnd: newEnd,
      instructorId,
      vehicleId,
      status: 'RESCHEDULED',
      ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
    },
    select: LESSON_SELECT,
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'LESSON_RESCHEDULE',
    entityType: 'Lesson',
    entityId: updated.id,
    metadata: { scheduledStart: newStart.toISOString(), instructorId, vehicleId },
    ipAddress,
  });

  return formatLesson(updated);
};

const cancelLesson = async ({ lessonId, reason, requester, ipAddress }) => {
  const existing = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: {
      learner: true,
      enrollment: { include: { course: true } },
    },
  });

  if (!existing) {
    throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
  }
  if (!['SCHEDULED', 'RESCHEDULED'].includes(existing.status)) {
    throw new AppError('Only upcoming scheduled lessons can be cancelled.', 400, 'CANNOT_CANCEL');
  }

  const role = requester.role.name;
  if (role === 'LEARNER' && existing.learner.userId !== requester.id) {
    throw new AppError('You can only cancel your own lessons.', 403, 'FORBIDDEN');
  }

  // BUSINESS RULE: Cancellation < 3 hours before a lesson still consumes one lesson credit
  const lateCancel = isLateCancellation(existing.scheduledStart);
  const consumeCredit = lateCancel && !existing.creditConsumed;

  const ops = [
    prisma.lesson.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelReason: reason || null,
        cancelledById: requester.id,
        creditConsumed: existing.creditConsumed || consumeCredit,
      },
      select: LESSON_SELECT,
    }),
    prisma.bookingReminder.updateMany({
      where: { lessonId: existing.id, status: 'PENDING' },
      data: { status: 'DISMISSED' },
    }),
  ];

  if (consumeCredit) {
    ops.push(
      prisma.enrollment.update({
        where: { id: existing.enrollmentId },
        data: { lessonsUsed: { increment: 1 } },
      })
    );
  }

  const [updated] = await prisma.$transaction(ops);

  await recordAuditLog({
    actorId: requester.id,
    action: 'LESSON_CANCEL',
    entityType: 'Lesson',
    entityId: updated.id,
    metadata: { lateCancel, creditConsumed: consumeCredit, reason: reason || null },
    ipAddress,
  });

  return {
    lesson: formatLesson(updated),
    lateCancellation: lateCancel,
    creditConsumed: consumeCredit,
  };
};

const completeLesson = async ({ lessonId, requester, ipAddress }) => {
  const existing = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { instructor: true },
  });

  if (!existing) {
    throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
  }
  if (!['SCHEDULED', 'RESCHEDULED'].includes(existing.status)) {
    throw new AppError('Lesson cannot be marked complete from its current status.', 400, 'INVALID_STATUS');
  }

  const role = requester.role.name;
  if (role === 'INSTRUCTOR' && existing.instructor.userId !== requester.id) {
    throw new AppError('You can only complete lessons assigned to you.', 403, 'FORBIDDEN');
  }

  const consumeCredit = !existing.creditConsumed;

  const ops = [
    prisma.lesson.update({
      where: { id: existing.id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        creditConsumed: true,
      },
      select: LESSON_SELECT,
    }),
  ];

  if (consumeCredit) {
    ops.push(
      prisma.enrollment.update({
        where: { id: existing.enrollmentId },
        data: { lessonsUsed: { increment: 1 } },
      })
    );
  }

  const [updated] = await prisma.$transaction(ops);

  await recordAuditLog({
    actorId: requester.id,
    action: 'LESSON_COMPLETE',
    entityType: 'Lesson',
    entityId: updated.id,
    ipAddress,
  });

  return formatLesson(updated);
};

const listUpcomingReminders = async (userId) => {
  return prisma.bookingReminder.findMany({
    where: {
      recipientUserId: userId,
      status: 'PENDING',
    },
    orderBy: { scheduledFor: 'asc' },
    take: 20,
    include: {
      lesson: {
        select: {
          lessonCode: true,
          scheduledStart: true,
          status: true,
        },
      },
    },
  });
};

module.exports = {
  findAvailableResources,
  listLessons,
  bookLesson,
  rescheduleLesson,
  cancelLesson,
  completeLesson,
  listUpcomingReminders,
};
