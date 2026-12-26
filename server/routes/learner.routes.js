const express = require('express');
const learnerController = require('../controllers/learner.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { handleDocumentUpload } = require('../middleware/upload');
const {
  createLearnerSchema,
  updateLearnerProfileSchema,
  updateLearnerStatusSchema,
  listLearnersQuerySchema,
} = require('../validators/learner.validator');
const { uploadDocumentMetaSchema } = require('../validators/document.validator');

const router = express.Router();

router.use(authenticate);

// Self-service learner profile endpoints
router.get('/me', authorize('LEARNER'), learnerController.getMyProfile);
router.patch(
  '/me',
  authorize('LEARNER'),
  validate(updateLearnerProfileSchema),
  learnerController.updateMyProfile
);

// Staff & Admin learner directory & registration
router.get(
  '/',
  authorize('ADMIN', 'STAFF'),
  validate(listLearnersQuerySchema, 'query'),
  learnerController.getLearners
);
router.post(
  '/',
  authorize('ADMIN', 'STAFF'),
  validate(createLearnerSchema),
  learnerController.createLearner
);

// Detail & updates (ownership check enforced in service for LEARNER)
router.get('/:id', authorize('ADMIN', 'STAFF', 'LEARNER'), learnerController.getLearnerById);
router.patch(
  '/:id',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  validate(updateLearnerProfileSchema),
  learnerController.updateLearner
);
router.patch(
  '/:id/status',
  authorize('ADMIN', 'STAFF'),
  validate(updateLearnerStatusSchema),
  learnerController.updateStatus
);

// Documents (ownership checked in service)
router.get(
  '/:id/documents',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  learnerController.getLearnerDocuments
);
router.post(
  '/:id/documents',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  handleDocumentUpload,
  validate(uploadDocumentMetaSchema),
  learnerController.uploadDocument
);

module.exports = router;
