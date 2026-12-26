const learnerService = require('../services/learner.service');
const documentService = require('../services/document.service');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/apiResponse');

const getLearners = async (req, res, next) => {
  try {
    const result = await learnerService.listLearners(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learners retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const getMyProfile = async (req, res, next) => {
  try {
    const learner = await learnerService.getMyLearnerProfile(req.user.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner profile retrieved successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const updateMyProfile = async (req, res, next) => {
  try {
    if (!req.user.learner?.id) {
      throw new AppError('Learner profile not found for this account.', 404, 'LEARNER_NOT_FOUND');
    }
    const learner = await learnerService.updateLearnerProfile({
      learnerId: req.user.learner.id,
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profile updated successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const getLearnerById = async (req, res, next) => {
  try {
    const learner = await learnerService.getLearnerDetail({
      learnerId: req.params.id,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner details retrieved successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const createLearner = async (req, res, next) => {
  try {
    const learner = await learnerService.registerLearnerByStaff({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Learner registered successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const updateLearner = async (req, res, next) => {
  try {
    const learner = await learnerService.updateLearnerProfile({
      learnerId: req.params.id,
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner profile updated successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const updateStatus = async (req, res, next) => {
  try {
    const learner = await learnerService.updateLearnerStatus({
      learnerId: req.params.id,
      status: req.body.status,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner status updated successfully.',
      data: { learner },
    });
  } catch (err) {
    return next(err);
  }
};

const getLearnerDocuments = async (req, res, next) => {
  try {
    const documents = await documentService.listLearnerDocuments({
      learnerId: req.params.id,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner documents retrieved successfully.',
      data: { documents },
    });
  } catch (err) {
    return next(err);
  }
};

const uploadDocument = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new AppError('Please attach a document file to upload.', 400, 'FILE_REQUIRED');
    }
    const document = await documentService.uploadLearnerDocument({
      learnerId: req.params.id,
      file: req.file,
      meta: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Document uploaded successfully.',
      data: { document },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getLearners,
  getMyProfile,
  updateMyProfile,
  getLearnerById,
  createLearner,
  updateLearner,
  updateStatus,
  getLearnerDocuments,
  uploadDocument,
};
