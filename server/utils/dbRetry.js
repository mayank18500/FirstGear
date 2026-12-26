// Retries transient Neon Serverless PostgreSQL connection / wake-up errors once
const isTransientConnectionError = (err) => {
  if (!err) return false;
  const code = err.code || '';
  const msg = String(err.message || '');
  return (
    ['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(code) ||
    msg.includes("Can't reach database server") ||
    msg.includes('Server has closed the connection') ||
    msg.includes('Connection pool') ||
    msg.includes('Timed out fetching a new connection')
  );
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withDbRetry = async (operation, { retries = 2, delayMs = 800 } = {}) => {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await operation();
    } catch (err) {
      lastError = err;
      if (!isTransientConnectionError(err) || attempt === retries) {
        throw err;
      }
      await sleep(delayMs * (attempt + 1));
    }
  }
  throw lastError;
};

module.exports = {
  isTransientConnectionError,
  withDbRetry,
};
