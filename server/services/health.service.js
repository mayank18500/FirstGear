const prisma = require('../config/prisma');
const env = require('../config/env');

const isPlaceholderUrl = (url) =>
  !url || url.includes('NEON_USER') || url.includes('NEON_PASSWORD') || url.includes('ep-your-project');

const getConnectionMeta = () => {
  const hasRuntimeUrl = Boolean(env.databaseUrl) && !isPlaceholderUrl(env.databaseUrl);
  const hasDirectUrl = Boolean(env.directUrl) && !isPlaceholderUrl(env.directUrl);
  const usesPooler = hasRuntimeUrl && env.databaseUrl.includes('-pooler');
  const usesSsl = hasRuntimeUrl && env.databaseUrl.includes('sslmode=require');

  return {
    provider: 'neon-postgresql',
    pooledRuntimeConfigured: hasRuntimeUrl && usesPooler,
    directMigrationConfigured: hasDirectUrl,
    sslRequired: usesSsl,
  };
};

const checkDatabaseConnection = async () => {
  const meta = getConnectionMeta();

  if (!env.databaseUrl || isPlaceholderUrl(env.databaseUrl)) {
    return {
      status: 'disconnected',
      latencyMs: null,
      error:
        'DATABASE_URL in server/.env is missing or still uses placeholder Neon credentials.',
      ...meta,
    };
  }

  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'connected',
      latencyMs: Date.now() - startedAt,
      error: null,
      ...meta,
    };
  } catch (err) {
    // Never expose database credentials, hostnames, or raw connection strings
    let safeMessage = 'Unable to connect to Neon PostgreSQL database.';
    if (err && typeof err.message === 'string') {
      const msg = err.message;
      if (msg.includes('Authentication failed')) {
        safeMessage = 'Neon authentication failed. Verify DATABASE_URL credentials in server/.env.';
      } else if (msg.includes('does not exist')) {
        safeMessage = 'Target Neon database does not exist. Verify the database name in DATABASE_URL.';
      } else if (msg.includes('prepared statement')) {
        safeMessage =
          'PgBouncer prepared statement conflict detected. Add &pgbouncer=true to your pooled DATABASE_URL.';
      } else if (msg.includes('SSL') || msg.includes('TLS')) {
        safeMessage = 'SSL/TLS error connecting to Neon. Ensure sslmode=require is set in DATABASE_URL.';
      } else if (msg.includes("Can't reach database server") || msg.includes('ENOTFOUND')) {
        safeMessage =
          'Neon database server is unreachable. Check your internet connection, Neon project status, and DATABASE_URL.';
      }
    }

    return {
      status: 'disconnected',
      latencyMs: Date.now() - startedAt,
      error: safeMessage,
      ...meta,
    };
  }
};

const getHealthStatus = async () => {
  const database = await checkDatabaseConnection();

  return {
    service: 'firstgear-api',
    version: '1.0.0',
    phase: 'Phase 4 - Instructor, Vehicle & Scheduling Management',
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
