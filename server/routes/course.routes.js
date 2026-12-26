const express = require('express');
const courseController = require('../controllers/course.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createCourseSchema, updateCourseSchema } = require('../validators/course.validator');

const router = express.Router();

// Public course catalog reads (active courses by default)
router.get('/', courseController.getCourses);
router.get('/:id', courseController.getCourse);

// Admin-only course management
router.post(
  '/',
  authenticate,
  authorize('ADMIN'),
  validate(createCourseSchema),
  courseController.createCourse
);
router.patch(
  '/:id',
  authenticate,
  authorize('ADMIN'),
  validate(updateCourseSchema),
  courseController.updateCourse
);

module.exports = router;
