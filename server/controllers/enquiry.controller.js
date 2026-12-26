const enquiryService = require('../services/enquiry.service');
const { sendSuccess } = require('../utils/apiResponse');

const getEnquiries = async (req, res, next) => {
  try {
    const result = await enquiryService.listEnquiries(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiries retrieved successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

const createEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.createEnquiry({
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Enquiry recorded successfully.',
      data: { enquiry },
    });
  } catch (err) {
    return next(err);
  }
};

const updateEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.updateEnquiry({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiry updated successfully.',
      data: { enquiry },
    });
  } catch (err) {
    return next(err);
  }
};

const convertEnquiry = async (req, res, next) => {
  try {
    const result = await enquiryService.convertEnquiryToEnrollment({
      id: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Enquiry converted to learner enrollment successfully.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  getEnquiries,
  createEnquiry,
  updateEnquiry,
  convertEnquiry,
};
