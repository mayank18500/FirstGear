const { PrismaClient } = require('@prisma/client');
const env = require('./env');

// Reuse a single PrismaClient instance across hot reloads in development
const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__firstgearPrisma ||
  new PrismaClient({
    log: env.nodeEnv === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.nodeEnv !== 'production') {
  globalForPrisma.__firstgearPrisma = prisma;
}

module.exports = prisma;
