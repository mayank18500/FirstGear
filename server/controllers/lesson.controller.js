const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const lessonService = require('../services/lesson.service');
const { resolveLessonDurationMinutes, resolveRequiredVehicleType } = require('../utils/schedule');
const { sendSuccess } = require('../utils/apiResponse');

const getAvailability = async (req, res, next) => {
  try {
    let { durationMinutes, vehicleType } = req.query;
    let womanInstructorOnly = req.query.womanInstructorOnly === 'true';

    if (req.query.enrollmentId) {
      const enrollment = await prisma.enrollment.findUnique({
        where: { id: req.query.enrollmentId },
        include: { course: true },
      });
      if (!enrollment) {
        throw new AppError('Enrollment not found.', 404, 'ENROLLMENT_NOT_FOUND');
      }
      durationMinutes = resolveLessonDurationMinutes(enrollment.course);
      vehicleType = resolveRequiredVehicleType(enrollment.course);
      if (req.query.womanInstructorOnly === undefined) {
        womanInstructorOnly = enrollment.prefersWomanInstructor;
      }
    }

    if (!vehicleType) {
      vehicleType = 'CAR';
    }

    const result = await lessonService.findAvailableResources({
      scheduledStart: req.query.scheduledStart,
      durationMinutes: Number(durationMinutes),
      vehicleType,
      womanInstructorOnly,
    });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Available instructors and vehicles retrieved.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const getLessons = async (req, res, next) => {
  try {
    const result = await lessonService.listLessons({
      ...req.query,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Lessons retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const bookLesson = async (req, res, next) => {
  try {
    const lesson = await lessonService.bookLesson({
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Lesson booked successfully.',
      data: { lesson },
    });
  } catch (err) {
    return next(err);
  }
};

const rescheduleLesson = async (req, res, next) => {
  try {
    const lesson = await lessonService.rescheduleLesson({
      lessonId: req.params.id,
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Lesson rescheduled successfully.',
      data: { lesson },
    });
  } catch (err) {
    return next(err);
  }
};

const cancelLesson = async (req, res, next) => {
  try {
    const result = await lessonService.cancelLesson({
      lessonId: req.params.id,
      reason: req.body.reason,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: result.creditConsumed
        ? 'Lesson cancelled within 3 hours — one lesson credit was consumed.'
        : 'Lesson cancelled successfully with no credit consumed.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const completeLesson = async (req, res, next) => {
  try {
    const lesson = await lessonService.completeLesson({
      lessonId: req.params.id,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Lesson marked completed and credit counted.',
      data: { lesson },
    });
  } catch (err) {
    return next(err);
  }
};

const getReminders = async (req, res, next) => {
  try {
    const reminders = await lessonService.listUpcomingReminders(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Upcoming reminders retrieved.',
      data: { reminders },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getAvailability,
  getLessons,
  bookLesson,
  rescheduleLesson,
  cancelLesson,
  completeLesson,
  getReminders,
};
