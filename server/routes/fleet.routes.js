const express = require('express');
const fleetController = require('../controllers/fleet.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createServiceLogSchema,
  createFuelLogSchema,
  createFineSchema,
  updateFineStatusSchema,
  createDrivingLogSchema,
  reportBreakdownSchema,
  resolveBreakdownSchema,
} = require('../validators/fleet.validator');

const router = express.Router();

router.use(authenticate);

router.get('/overview', authorize('ADMIN', 'STAFF', 'INSTRUCTOR'), fleetController.getOverview);
router.post('/services', authorize('ADMIN', 'STAFF'), validate(createServiceLogSchema), fleetController.addServiceLog);
router.post('/fuel', authorize('ADMIN', 'STAFF', 'INSTRUCTOR'), validate(createFuelLogSchema), fleetController.addFuelLog);
router.post('/fines', authorize('ADMIN', 'STAFF'), validate(createFineSchema), fleetController.addFine);
router.patch('/fines/:id', authorize('ADMIN', 'STAFF'), validate(updateFineStatusSchema), fleetController.updateFineStatus);
router.post('/driving-logs', authorize('ADMIN', 'STAFF', 'INSTRUCTOR'), validate(createDrivingLogSchema), fleetController.addDrivingLog);
router.post('/breakdowns', authorize('ADMIN', 'STAFF', 'INSTRUCTOR'), validate(reportBreakdownSchema), fleetController.reportBreakdown);
router.post('/breakdowns/:id/reassign', authorize('ADMIN', 'STAFF'), fleetController.reassignBreakdown);
router.patch('/breakdowns/:id', authorize('ADMIN', 'STAFF'), validate(resolveBreakdownSchema), fleetController.resolveBreakdown);

module.exports = router;
