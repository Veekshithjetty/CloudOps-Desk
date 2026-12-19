const { ZodError } = require('zod');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const MONGO_CONNECTIVITY_ERRORS = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoServerSelectionError',
  'MongoTopologyClosedError',
  'MongooseServerSelectionError',
]);

function isMongoConnectivityError(error) {
  const pending = [error];
  const seen = new Set();
  while (pending.length) {
    const current = pending.pop();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);
    if (MONGO_CONNECTIVITY_ERRORS.has(current.name)) return true;
    pending.push(current.cause, current.reason);
  }
  return false;
}

function notFound(req, _res, next) {
  next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl.split('?')[0]}`, 'ROUTE_NOT_FOUND'));
}

function safeRoute(req) {
  const route = req.route && typeof req.route.path === 'string' ? req.route.path : 'unmatched';
  const base = typeof req.baseUrl === 'string' ? req.baseUrl : '';
  return `${base}${route}`.slice(0, 200);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  let details;

  if (err instanceof AppError) {
    ({ statusCode: status, message, code, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.name === 'ValidationError' && err.errors) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    message = 'Invalid identifier';
  } else if (err.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    message = field === 'email' ? 'An account with this email already exists' : `Duplicate ${field}`;
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON body';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body too large';
  } else if (isMongoConnectivityError(err)) {
    status = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'Database temporarily unavailable';
  }

  if (status >= 500 && !env.isTest) {
    const entry = {
      requestId: req.requestId || 'unavailable',
      method: typeof req.method === 'string' ? req.method : 'UNKNOWN',
      route: safeRoute(req),
      status,
      classification: code === 'INTERNAL_ERROR' ? 'UNEXPECTED_ERROR' : code,
    };
    console.error(JSON.stringify(entry));
  }

  const body = { success: false, error: { message, code } };
  if (details) body.error.details = details;
  return res.status(status).json(body);
}

module.exports = { notFound, errorHandler, isMongoConnectivityError };
