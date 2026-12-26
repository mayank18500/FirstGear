const courseService = require('../services/course.service');
const { sendSuccess } = require('../utils/apiResponse');

const getCourses = async (req, res, next) => {
  try {
    const includeInactive = req.query.includeInactive === 'true';
    const courses = await courseService.listActiveCourses({ includeInactive });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Courses retrieved successfully.',
      data: { courses },
    });
  } catch (err) {
    return next(err);
  }
};

const getCourse = async (req, res, next) => {
  try {
    const course = await courseService.getCourseById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Course retrieved successfully.',
      data: { course },
    });
  } catch (err) {
    return next(err);
  }
};

const createCourse = async (req, res, next) => {
  try {
    const course = await courseService.createCourse({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Course created successfully.',
      data: { course },
    });
  } catch (err) {
    return next(err);
  }
};

const updateCourse = async (req, res, next) => {
  try {
    const course = await courseService.updateCourse({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Course updated successfully.',
      data: { course },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getCourses,
  getCourse,
  createCourse,
  updateCourse,
};
