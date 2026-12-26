const instructorService = require('../services/instructor.service');
const { sendSuccess } = require('../utils/apiResponse');

const getInstructors = async (req, res, next) => {
  try {
    const instructors = await instructorService.listInstructors(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Instructors retrieved successfully.',
      data: { instructors },
    });
  } catch (err) {
    return next(err);
  }
};

const createInstructor = async (req, res, next) => {
  try {
    const instructor = await instructorService.createInstructor({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Instructor created successfully.',
      data: { instructor },
    });
  } catch (err) {
    return next(err);
  }
};

const updateInstructor = async (req, res, next) => {
  try {
    const instructor = await instructorService.updateInstructor({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Instructor updated successfully.',
      data: { instructor },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getInstructors,
  createInstructor,
  updateInstructor,
};
