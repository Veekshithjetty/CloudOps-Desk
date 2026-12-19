if (process.env.NODE_ENV !== 'test') require('dotenv').config({ quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProd = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('JWT_SECRET must be set to a random value of at least 32 characters in production');
}

module.exports = {
  nodeEnv,
  isProd,
  isTest,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/cloudops_desk',
  testMongoUri: process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/cloudops_desk_test',
  // The fallback secret is for local development and tests only; production refuses to start without a real one.
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me-0123456789',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  authRateLimitMax: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
};
