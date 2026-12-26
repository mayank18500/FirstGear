const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const env = require('../config/env');

const getAccessSecret = () => {
  if (!env.jwtAccessSecret) {
    throw new Error('JWT_ACCESS_SECRET is not configured in server/.env');
  }
  return env.jwtAccessSecret;
};

const signAccessToken = (user) => {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role.name,
    },
    getAccessSecret(),
    {
      expiresIn: env.jwtAccessExpiresIn,
      issuer: 'firstgear-api',
    }
  );
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, getAccessSecret(), {
    issuer: 'firstgear-api',
  });
};

// Opaque high-entropy refresh token; only its SHA-256 hash is persisted in PostgreSQL
const generateRefreshToken = () => {
  return crypto.randomBytes(48).toString('hex');
};

const hashToken = (rawToken) => {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
};

const parseDurationToMs = (value) => {
  if (typeof value === 'number') return value;
  const match = String(value || '').match(/^(\d+)([smhd])$/i);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * multipliers[unit];
};

const getRefreshTokenExpiryDate = () => {
  return new Date(Date.now() + parseDurationToMs(env.jwtRefreshExpiresIn));
};

const getRefreshCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/api/auth',
  maxAge: parseDurationToMs(env.jwtRefreshExpiresIn),
});

const getClearRefreshCookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProduction,
  path: '/api/auth',
});

module.exports = {
  signAccessToken,
  verifyAccessToken,
  generateRefreshToken,
  hashToken,
  getRefreshTokenExpiryDate,
  getRefreshCookieOptions,
  getClearRefreshCookieOptions,
};
