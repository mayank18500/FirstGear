const express = require('express');
const lessonController = require('../controllers/lesson.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  bookLessonSchema,
  rescheduleLessonSchema,
  cancelLessonSchema,
  availabilityQuerySchema,
  listLessonsQuerySchema,
} = require('../validators/lesson.validator');

const router = express.Router();

router.use(authenticate);

router.get('/reminders/upcoming', lessonController.getReminders);
router.get(
  '/availability',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(availabilityQuerySchema, 'query'),
  lessonController.getAvailability
);

router.get('/', validate(listLessonsQuerySchema, 'query'), lessonController.getLessons);
router.post(
  '/',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(bookLessonSchema),
  lessonController.bookLesson
);
router.patch(
  '/:id/reschedule',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(rescheduleLessonSchema),
  lessonController.rescheduleLesson
);
router.patch(
  '/:id/cancel',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(cancelLessonSchema),
  lessonController.cancelLesson
);
router.patch(
  '/:id/complete',
  authorize('ADMIN', 'STAFF', 'INSTRUCTOR'),
  lessonController.completeLesson
);

module.exports = router;
