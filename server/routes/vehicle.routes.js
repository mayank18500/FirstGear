const express = require('express');
const vehicleController = require('../controllers/vehicle.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createVehicleSchema,
  updateVehicleSchema,
  listVehiclesQuerySchema,
} = require('../validators/vehicle.validator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'STAFF', 'INSTRUCTOR'),
  validate(listVehiclesQuerySchema, 'query'),
  vehicleController.getVehicles
);

router.post(
  '/',
  authorize('ADMIN'),
  validate(createVehicleSchema),
  vehicleController.createVehicle
);
router.patch(
  '/:id',
  authorize('ADMIN', 'STAFF'),
  validate(updateVehicleSchema),
  vehicleController.updateVehicle
);

module.exports = router;
