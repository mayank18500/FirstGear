const express = require('express');
const documentController = require('../controllers/document.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { verifyDocumentSchema } = require('../validators/document.validator');

const router = express.Router();

router.use(authenticate);

// Protected download (ADMIN, STAFF, or owning LEARNER)
router.get(
  '/:id/download',
  authorize('ADMIN', 'STAFF', 'LEARNER'),
  documentController.downloadDocument
);

// Document verification restricted to ADMIN & STAFF
router.patch(
  '/:id/verify',
  authorize('ADMIN', 'STAFF'),
  validate(verifyDocumentSchema),
  documentController.verifyDocument
);

module.exports = router;
