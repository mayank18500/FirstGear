const express = require('express');
const enquiryController = require('../controllers/enquiry.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
  createEnquirySchema,
  updateEnquirySchema,
  convertEnquirySchema,
  listEnquiriesQuerySchema,
} = require('../validators/enquiry.validator');

const router = express.Router();

// Enquiry management restricted to ADMIN & STAFF
router.use(authenticate, authorize('ADMIN', 'STAFF'));

router.get('/', validate(listEnquiriesQuerySchema, 'query'), enquiryController.getEnquiries);
router.post('/', validate(createEnquirySchema), enquiryController.createEnquiry);
router.patch('/:id', validate(updateEnquirySchema), enquiryController.updateEnquiry);
router.post('/:id/convert', validate(convertEnquirySchema), enquiryController.convertEnquiry);

module.exports = router;
