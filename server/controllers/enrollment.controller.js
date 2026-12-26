const enrollmentService = require('../services/enrollment.service');
const { sendSuccess } = require('../utils/apiResponse');

const getEnrollments = async (req, res, next) => {
  try {
    const result = await enrollmentService.listEnrollments({
      ...req.query,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enrollments retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const createEnrollment = async (req, res, next) => {
  try {
    const enrollment = await enrollmentService.createEnrollment({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Course assigned and enrollment created.',
      data: { enrollment },
    });
  } catch (err) {
    return next(err);
  }
};

const updateEnrollmentStatus = async (req, res, next) => {
  try {
    const enrollment = await enrollmentService.updateEnrollmentStatus({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enrollment status updated.',
      data: { enrollment },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getEnrollments,
  createEnrollment,
  updateEnrollmentStatus,
};
