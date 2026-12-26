const express = require('express');
const theoryController = require('../controllers/theory.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { quizQuerySchema, submitTestSchema } = require('../validators/theory.validator');

const router = express.Router();

router.use(authenticate);

router.get('/questions', validate(quizQuerySchema, 'query'), theoryController.getQuiz);
router.post(
  '/submit',
  authorize('LEARNER'),
  validate(submitTestSchema),
  theoryController.submitTest
);
router.get('/attempts/me', authorize('LEARNER'), theoryController.getMyAttempts);

module.exports = router;
