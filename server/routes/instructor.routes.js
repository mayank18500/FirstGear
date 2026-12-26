const express = require('express');
const instructorController = require('../controllers/instructor.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createInstructorSchema,
  updateInstructorSchema,
  listInstructorsQuerySchema,
} = require('../validators/instructor.validator');

const router = express.Router();

router.use(authenticate);

// ADMIN & STAFF can view instructors; learners can view active instructors when scheduling
router.get(
  '/',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(listInstructorsQuerySchema, 'query'),
  instructorController.getInstructors
);

router.post(
  '/',
  authorize('ADMIN'),
  validate(createInstructorSchema),
  instructorController.createInstructor
);
router.patch(
  '/:id',
  authorize('ADMIN', 'STAFF'),
  validate(updateInstructorSchema),
  instructorController.updateInstructor
);

module.exports = router;
