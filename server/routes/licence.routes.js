const express = require('express');
const licenceController = require('../controllers/licence.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  upsertLicenceSchema,
  verifyLicenceSchema,
  scheduleRtoTestSchema,
  recordTestResultSchema,
  addExtraLessonsSchema,
} = require('../validators/licence.validator');

const router = express.Router();

router.use(authenticate);

// Learner Licences
router.get('/', authorize('ADMIN', 'STAFF', 'LEARNER'), licenceController.getLicences);
router.post(
  '/',
  authorize('ADMIN', 'STAFF'),
  validate(upsertLicenceSchema),
  licenceController.saveLicence
);
router.patch(
  '/:id/verify',
  authorize('ADMIN', 'STAFF'),
  validate(verifyLicenceSchema),
  licenceController.verifyLicence
);

// RTO Driving Tests
router.get('/tests', authorize('ADMIN', 'STAFF', 'LEARNER'), licenceController.getTests);
router.post(
  '/tests',
  authorize('ADMIN', 'STAFF'),
  validate(scheduleRtoTestSchema),
  licenceController.scheduleTest
);
router.patch(
  '/tests/:id/result',
  authorize('ADMIN', 'STAFF'),
  validate(recordTestResultSchema),
  licenceController.recordResult
);

// Extra lessons after failed test or additional practice
router.post(
  '/enrollments/:enrollmentId/extra-lessons',
  authorize('ADMIN', 'STAFF'),
  validate(addExtraLessonsSchema),
  licenceController.addExtraLessons
);

module.exports = router;
