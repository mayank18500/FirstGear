const prisma = require('../config/prisma');
const env = require('../config/env');

const checkDatabaseConnection = async () => {
  if (!env.databaseUrl) {
    return {
      status: 'disconnected',
      latencyMs: null,
      error: 'DATABASE_URL is not configured in server/.env',
    };
  }

  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'connected',
      latencyMs: Date.now() - startedAt,
      error: null,
    };
  } catch (err) {
    // Avoid exposing database credentials or raw connection strings
    let safeMessage = 'Unable to connect to PostgreSQL database.';
    if (err && typeof err.message === 'string') {
      if (err.message.includes('Authentication failed')) {
        safeMessage = 'PostgreSQL authentication failed. Verify credentials in server/.env.';
      } else if (err.message.includes('does not exist')) {
        safeMessage = 'Target database does not exist yet. Create the "firstgear" database in pgAdmin 4 or psql.';
      } else if (err.message.includes("Can't reach database server")) {
        safeMessage = 'PostgreSQL server is unreachable at the configured host/port.';
      }
    }

    return {
      status: 'disconnected',
      latencyMs: Date.now() - startedAt,
      error: safeMessage,
    };
  }
};

const getHealthStatus = async () => {
  const database = await checkDatabaseConnection();

  return {
    service: 'firstgear-api',
    version: '1.0.0',
    phase: 'Phase 1 - Foundation & Connectivity',
    environment: env.nodeEnv,
    status: database.status === 'connected' ? 'healthy' : 'degraded',
    uptimeSeconds: Math.floor(process.uptime()),
    database,
  };
};

module.exports = {
  checkDatabaseConnection,
  getHealthStatus,
};
