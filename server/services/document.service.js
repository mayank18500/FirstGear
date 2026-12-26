const fs = require('fs');
const path = require('path');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { UPLOAD_ROOT } = require('../middleware/upload');
const { recordAuditLog } = require('./audit.service');

const DOCUMENT_PUBLIC_SELECT = {
  id: true,
  learnerId: true,
  documentType: true,
  fileName: true,
  mimeType: true,
  fileSizeBytes: true,
  documentNumber: true,
  verificationStatus: true,
  rejectionReason: true,
  expiryDate: true,
  verifiedAt: true,
  createdAt: true,
  updatedAt: true,
  verifiedBy: {
    select: {
      firstName: true,
      lastName: true,
    },
  },
};

const assertDocumentAccess = async ({ learnerId, requester }) => {
  const learner = await prisma.learner.findUnique({
    where: { id: learnerId },
    select: { id: true, userId: true },
  });
  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const role = requester.role.name;
  if (role === 'ADMIN' || role === 'STAFF') return learner;
  if (role === 'LEARNER' && learner.userId === requester.id) return learner;

  throw new AppError('You do not have permission to access these documents.', 403, 'FORBIDDEN');
};

const uploadLearnerDocument = async ({ learnerId, file, meta, requester, ipAddress }) => {
  try {
    await assertDocumentAccess({ learnerId, requester });
  } catch (err) {
    // Clean up orphaned disk file if authorization fails
    if (file?.path && fs.existsSync(file.path)) {
      fs.unlinkSync(file.path);
    }
    throw err;
  }

  const doc = await prisma.document.create({
    data: {
      learnerId,
      documentType: meta.documentType,
      fileName: path.basename(file.originalname).slice(0, 180),
      storageKey: file.filename,
      mimeType: file.mimetype,
      fileSizeBytes: file.size,
      documentNumber: meta.documentNumber || null,
      expiryDate: meta.expiryDate ? new Date(`${meta.expiryDate}T00:00:00.000Z`) : null,
      verificationStatus: 'PENDING',
    },
    select: DOCUMENT_PUBLIC_SELECT,
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'DOCUMENT_UPLOAD',
    entityType: 'Document',
    entityId: doc.id,
    metadata: { learnerId, documentType: doc.documentType, mimeType: doc.mimeType },
    ipAddress,
  });

  return doc;
};

const listLearnerDocuments = async ({ learnerId, requester }) => {
  await assertDocumentAccess({ learnerId, requester });
  return prisma.document.findMany({
    where: { learnerId },
    select: DOCUMENT_PUBLIC_SELECT,
    orderBy: { createdAt: 'desc' },
  });
};

const getDocumentForDownload = async ({ documentId, requester }) => {
  const doc = await prisma.document.findUnique({
    where: { id: documentId },
    include: {
      learner: { select: { id: true, userId: true } },
    },
  });

  if (!doc) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const role = requester.role.name;
  const allowed =
    role === 'ADMIN' || role === 'STAFF' || (role === 'LEARNER' && doc.learner.userId === requester.id);
  if (!allowed) {
    throw new AppError('You do not have permission to download this document.', 403, 'FORBIDDEN');
  }

  // Prevent path traversal by resolving strictly within UPLOAD_ROOT
  const resolvedPath = path.resolve(UPLOAD_ROOT, path.basename(doc.storageKey));
  if (!resolvedPath.startsWith(UPLOAD_ROOT) || !fs.existsSync(resolvedPath)) {
    throw new AppError('Document file is missing from storage.', 404, 'FILE_MISSING');
  }

  return {
    filePath: resolvedPath,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
  };
};

const verifyDocument = async ({ documentId, payload, actorId, ipAddress }) => {
  const existing = await prisma.document.findUnique({ where: { id: documentId } });
  if (!existing) {
    throw new AppError('Document not found.', 404, 'DOCUMENT_NOT_FOUND');
  }

  const doc = await prisma.document.update({
    where: { id: documentId },
    data: {
      verificationStatus: payload.verificationStatus,
      verifiedById: payload.verificationStatus === 'PENDING' ? null : actorId,
      verifiedAt: payload.verificationStatus === 'PENDING' ? null : new Date(),
      rejectionReason:
        payload.verificationStatus === 'REJECTED' ? payload.rejectionReason || null : null,
    },
    select: DOCUMENT_PUBLIC_SELECT,
  });

  await recordAuditLog({
    actorId,
    action: 'DOCUMENT_VERIFY',
    entityType: 'Document',
    entityId: doc.id,
    metadata: { status: doc.verificationStatus },
    ipAddress,
  });

  return doc;
};

module.exports = {
  uploadLearnerDocument,
  listLearnerDocuments,
  getDocumentForDownload,
  verifyDocument,
};
