const prisma = require('../config/prisma');

const recordAuditLog = async ({
  actorId = null,
  action,
  entityType,
  entityId = null,
  metadata = null,
  ipAddress = null,
  tx = null,
}) => {
  const client = tx || prisma;
  try {
    await client.auditLog.create({
      data: {
        actorId,
        action,
        entityType,
        entityId,
        metadata: metadata || undefined,
        ipAddress: ipAddress || undefined,
      },
    });
  } catch (err) {
    // Do not break primary user flows if audit logging encounters a transient error
    console.error('[AUDIT] Failed to record audit log:', err.message);
  }
};

module.exports = {
  recordAuditLog,
};
