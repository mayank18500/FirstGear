const vehicleService = require('../services/vehicle.service');
const { sendSuccess } = require('../utils/apiResponse');

const getVehicles = async (req, res, next) => {
  try {
    const result = await vehicleService.listVehicles(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Vehicles retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const createVehicle = async (req, res, next) => {
  try {
    const vehicle = await vehicleService.createVehicle({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Vehicle added successfully.',
      data: { vehicle },
    });
  } catch (err) {
    return next(err);
  }
};

const updateVehicle = async (req, res, next) => {
  try {
    const vehicle = await vehicleService.updateVehicle({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Vehicle updated successfully.',
      data: { vehicle },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getVehicles,
  createVehicle,
  updateVehicle,
};
