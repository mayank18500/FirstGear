const crypto = require('crypto');

const generateCode = (prefix) => {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${year}-${suffix}`;
};

module.exports = {
  generateCode,
};
