const theoryService = require('../services/theory.service');
const AppError = require('../utils/appError');
const { sendSuccess } = require('../utils/apiResponse');

const getQuiz = async (req, res, next) => {
  try {
    const quiz = await theoryService.getQuizQuestions(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Theory practice test loaded.',
      data: quiz,
    });
  } catch (err) {
    return next(err);
  }
};

const submitTest = async (req, res, next) => {
  try {
    if (!req.user.learner?.id) {
      throw new AppError('Only learner accounts can submit theory practice tests.', 403, 'FORBIDDEN');
    }
    const result = await theoryService.submitTheoryTest({
      learnerId: req.user.learner.id,
      answers: req.body.answers,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: result.passed ? 'Congratulations! You passed the practice test.' : 'Test submitted. Review the explanations and try again.',
      data: { attempt: result },
    });
  } catch (err) {
    return next(err);
  }
};

const getMyAttempts = async (req, res, next) => {
  try {
    if (!req.user.learner?.id) {
      throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
    }
    const attempts = await theoryService.listMyAttempts(req.user.learner.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Theory test history retrieved.',
      data: { attempts },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getQuiz,
  submitTest,
  getMyAttempts,
};
