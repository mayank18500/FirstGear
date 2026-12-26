const licenceService = require('../services/licence.service');
const { sendSuccess } = require('../utils/apiResponse');

const getLicences = async (req, res, next) => {
  try {
    const result = await licenceService.listLicences({
      requester: req.user,
      learnerId: req.query.learnerId,
      alertOnly: req.query.alertOnly,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Learner licences retrieved.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const saveLicence = async (req, res, next) => {
  try {
    const licence = await licenceService.upsertLicence({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Learner licence saved (6-month expiry applied automatically if omitted).',
      data: { licence },
    });
  } catch (err) {
    return next(err);
  }
};

const verifyLicence = async (req, res, next) => {
  try {
    const licence = await licenceService.verifyLicence({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `Learner licence marked ${licence.verificationStatus}.`,
      data: { licence },
    });
  } catch (err) {
    return next(err);
  }
};

const getTests = async (req, res, next) => {
  try {
    const tests = await licenceService.listRtoTests({
      requester: req.user,
      result: req.query.result,
      learnerId: req.query.learnerId,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'RTO driving tests retrieved.',
      data: { tests },
    });
  } catch (err) {
    return next(err);
  }
};

const scheduleTest = async (req, res, next) => {
  try {
    const test = await licenceService.scheduleRtoTest({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message:
        test.attemptNumber > 1
          ? `RTO retest (Attempt #${test.attemptNumber}) scheduled.`
          : 'RTO driving test scheduled.',
      data: { test },
    });
  } catch (err) {
    return next(err);
  }
};

const recordResult = async (req, res, next) => {
  try {
    const test = await licenceService.recordTestResult({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `RTO test result recorded: ${test.result}.`,
      data: { test },
    });
  } catch (err) {
    return next(err);
  }
};

const addExtraLessons = async (req, res, next) => {
  try {
    const enrollment = await licenceService.addExtraLessons({
      enrollmentId: req.params.enrollmentId,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `Added ${req.body.count} extra lesson(s) to enrollment.`,
      data: { enrollment },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getLicences,
  saveLicence,
  verifyLicence,
  getTests,
  scheduleTest,
  recordResult,
  addExtraLessons,
};
