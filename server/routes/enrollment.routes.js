const express = require('express');
const enrollmentController = require('../controllers/enrollment.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createEnrollmentSchema,
  updateEnrollmentStatusSchema,
  listEnrollmentsQuerySchema,
} = require('../validators/enrollment.validator');

const router = express.Router();

router.use(authenticate);

// LEARNER sees only their own enrollments; ADMIN & STAFF see all
router.get(
  '/',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(listEnrollmentsQuerySchema, 'query'),
  enrollmentController.getEnrollments
);

// Course assignment & status tracking restricted to ADMIN & STAFF
router.post(
  '/',
  authorize('ADMIN', 'STAFF'),
  validate(createEnrollmentSchema),
  enrollmentController.createEnrollment
);
router.patch(
  '/:id/status',
  authorize('ADMIN', 'STAFF'),
  validate(updateEnrollmentStatusSchema),
  enrollmentController.updateEnrollmentStatus
);

module.exports = router;
