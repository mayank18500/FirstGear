const express = require('express');
const progressController = require('../controllers/progress.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { upsertAssessmentSchema, parentAccessSchema } = require('../validators/progress.validator');

const router = express.Router();

// Public read-only shared view for authorized parents (unguessable 48-hex-char token)
router.get('/parent/:shareToken', progressController.getParentView);

router.use(authenticate);

router.get('/me', authorize('LEARNER'), progressController.getMyProgress);
router.get(
  '/learners/:learnerId',
  authorize('ADMIN', 'STAFF', 'INSTRUCTOR', 'LEARNER'),
  progressController.getLearnerProgress
);
router.put(
  '/lessons/:lessonId/assessment',
  authorize('ADMIN', 'STAFF', 'INSTRUCTOR'),
  validate(upsertAssessmentSchema),
  progressController.saveAssessment
);
router.patch(
  '/learners/:learnerId/parent-access',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(parentAccessSchema),
  progressController.updateParentAccess
);

module.exports = router;
