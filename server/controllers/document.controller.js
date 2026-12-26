const documentService = require('../services/document.service');
const { sendSuccess } = require('../utils/apiResponse');

const downloadDocument = async (req, res, next) => {
  try {
    const fileInfo = await documentService.getDocumentForDownload({
      documentId: req.params.id,
      requester: req.user,
    });

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Type', fileInfo.mimeType);
    return res.download(fileInfo.filePath, fileInfo.fileName);
  } catch (err) {
    return next(err);
  }
};

const verifyDocument = async (req, res, next) => {
  try {
    const document = await documentService.verifyDocument({
      documentId: req.params.id,
      payload: req.body,
      actorId: req.user.id,
      ipAddress: req.ip || null,
    });
    return sendSuccess(res, {
      statusCode: 200,
      message: `Document marked as ${document.verificationStatus}.`,
      data: { document },
    });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  downloadDocument,
  verifyDocument,
};
