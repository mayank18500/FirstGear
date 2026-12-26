const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const prisma = require('./config/prisma');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { checkDatabaseConnection } = require('./services/health.service');

const app = express();

// Security & HTTP utilities
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));
}

// Rate limit general API traffic
app.use('/api', apiLimiter);

// API Routes
app.use('/api', routes);

// Root convenience route
app.get('/', (req, res) => {
  res.json({
    name: 'FirstGear Driving School Management System API',
    status: 'running',
    health: '/api/health',
  });
});

// 404 & centralized error handling
app.use(notFoundHandler);
app.use(errorHandler);

const startServer = async () => {
  const dbStatus = await checkDatabaseConnection();

  if (dbStatus.status === 'connected') {
    console.log(`[DB] Connected to Neon PostgreSQL (${dbStatus.latencyMs}ms)`);
  } else {
    console.warn(`[DB] Warning: ${dbStatus.error}`);
  }

  if (!dbStatus.directMigrationConfigured) {
    console.warn('[DB] Note: DIRECT_URL is missing or placeholder — required for Prisma migrations.');
  }

  const server = app.listen(env.port, () => {
    console.log(`[API] FirstGear server running on http://localhost:${env.port} (${env.nodeEnv})`);
    console.log(`[API] Allowing CORS origin: ${env.clientUrl}`);
  });

  const shutdown = async (signal) => {
    console.log(`\n[SYS] Received ${signal}. Closing server gracefully...`);
    server.close(async () => {
      await prisma.$disconnect();
      console.log('[SYS] Database disconnected. Shutdown complete.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

if (require.main === module) {
  startServer();
}

module.exports = app;
