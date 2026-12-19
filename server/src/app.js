const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { rateLimit } = require('express-rate-limit');
const env = require('./config/env');
const requestContext = require('./middleware/requestContext');
const sanitize = require('./middleware/sanitize');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const buildRouter = require('./routes');

function createApp({ authRateLimitMax = env.authRateLimitMax, corsOrigins = env.clientOrigins } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestContext);
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // Non-browser clients (curl, supertest) send no Origin header.
        if (!origin || corsOrigins.includes(origin)) return cb(null, true);
        return cb(null, false);
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );
  app.use(express.json({ limit: '50kb' }));
  app.use(sanitize);
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: env.isTest ? 100000 : 600,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, error: { message: 'Too many requests, slow down', code: 'RATE_LIMITED' } },
    })
  );
  app.use('/api', buildRouter({ authRateLimitMax }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
