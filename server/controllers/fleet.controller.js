const fleetService = require('../services/fleet.service');
const { sendSuccess } = require('../utils/apiResponse');

const getOverview = async (req, res, next) => {
  try {
    const overview = await fleetService.getFleetOverview();
    return sendSuccess(res, { message: 'Fleet operations overview retrieved.', data: overview });
  } catch (err) {
    return next(err);
  }
};

const addServiceLog = async (req, res, next) => {
  try {
    const log = await fleetService.addServiceLog({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Service record saved.', data: { log } });
  } catch (err) {
    return next(err);
  }
};

const addFuelLog = async (req, res, next) => {
  try {
    const log = await fleetService.addFuelLog({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Fuel log saved.', data: { log } });
  } catch (err) {
    return next(err);
  }
};

const addFine = async (req, res, next) => {
  try {
    const fine = await fleetService.addFine({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Traffic fine recorded.', data: { fine } });
  } catch (err) {
    return next(err);
  }
};

const updateFineStatus = async (req, res, next) => {
  try {
    const fine = await fleetService.updateFineStatus({
      id: req.params.id,
      status: req.body.status,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { message: `Fine marked ${fine.status}.`, data: { fine } });
  } catch (err) {
    return next(err);
  }
};

const addDrivingLog = async (req, res, next) => {
  try {
    const log = await fleetService.addDrivingLog({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { statusCode: 201, message: 'Driving log recorded.', data: { log } });
  } catch (err) {
    return next(err);
  }
};

const reportBreakdown = async (req, res, next) => {
  try {
    const report = await fleetService.reportBreakdown({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Breakdown reported and vehicle marked unavailable.',
      data: { report },
    });
  } catch (err) {
    return next(err);
  }
};

const reassignBreakdown = async (req, res, next) => {
  try {
    const result = await fleetService.reassignBreakdownLessons({
      breakdownId: req.params.id,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      message: `Reassigned ${result.reassigned.length} of ${result.totalImpacted} impacted lesson(s).`,
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const resolveBreakdown = async (req, res, next) => {
  try {
    const report = await fleetService.resolveBreakdown({
      breakdownId: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, { message: `Breakdown updated to ${report.status}.`, data: { report } });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getOverview,
  addServiceLog,
  addFuelLog,
  addFine,
  updateFineStatus,
  addDrivingLog,
  reportBreakdown,
  reassignBreakdown,
  resolveBreakdown,
};
