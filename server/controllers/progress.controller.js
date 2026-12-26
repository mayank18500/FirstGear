const progressService = require('../services/progress.service');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/apiResponse');

const saveAssessment = async (req, res, next) => {
  try {
    const assessment = await progressService.upsertLessonAssessment({
      lessonId: req.params.lessonId,
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Skill assessment saved successfully.',
      data: { assessment },
    });
  } catch (err) {
    return next(err);
  }
};

const getMyProgress = async (req, res, next) => {
  try {
    if (!req.user.learner?.id) {
      throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
    }
    const progress = await progressService.getLearnerProgress({
      learnerId: req.user.learner.id,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Progress summary retrieved.',
      data: progress,
    });
  } catch (err) {
    return next(err);
  }
};

const getLearnerProgress = async (req, res, next) => {
  try {
    const progress = await progressService.getLearnerProgress({
      learnerId: req.params.learnerId,
      requester: req.user,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner progress retrieved.',
      data: progress,
    });
  } catch (err) {
    return next(err);
  }
};

const updateParentAccess = async (req, res, next) => {
  try {
    const result = await progressService.updateParentAccess({
      learnerId: req.params.learnerId,
      payload: req.body,
      requester: req.user,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: result.parentAccessEnabled
        ? 'Parent progress sharing enabled.'
        : 'Parent progress sharing disabled.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const getParentView = async (req, res, next) => {
  try {
    const progress = await progressService.getParentViewByToken(req.params.shareToken);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Shared learner progress retrieved.',
      data: progress,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  saveAssessment,
  getMyProgress,
  getLearnerProgress,
  updateParentAccess,
  getParentView,
};
