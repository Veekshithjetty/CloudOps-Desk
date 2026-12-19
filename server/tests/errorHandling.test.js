const vi = globalThis.vi;
const mongoose = require('mongoose');
const { errorHandler } = require('../src/middleware/errorHandler');
const AppError = require('../src/utils/AppError');
const health = require('../src/controllers/miscController').health;
const { app, request, setupDb, teardownDb } = require('./helpers');
const env = require('../src/config/env');

beforeAll(setupDb);
afterAll(teardownDb);

function invokeError(error, req = {}) {
  const res = {
    statusCode: null,
    body: null,
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  errorHandler(error, req, res, () => {});
  return res;
}

test('request correlation IDs are generated and returned on responses', async () => {
  const response = await request(app).get('/api/health');
  expect(response.headers['x-request-id']).toEqual(expect.any(String));
  expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/i);
});

test('centralized errors preserve the response envelope and recognized mappings', () => {
  expect(invokeError(new AppError(403, 'Forbidden', 'FORBIDDEN')).body).toEqual({
    success: false,
    error: { message: 'Forbidden', code: 'FORBIDDEN' },
  });
  expect(invokeError(Object.assign(new Error(), { name: 'MongoServerSelectionError' }))).toMatchObject({
    statusCode: 503,
    body: { success: false, error: { message: 'Database temporarily unavailable', code: 'DATABASE_UNAVAILABLE' } },
  });
  expect(invokeError(new Error('unexpected')).body).toEqual({
    success: false,
    error: { message: 'Internal server error', code: 'INTERNAL_ERROR' },
  });
});

test('unrecognized database-like errors remain internal errors', () => {
  const error = Object.assign(new Error('driver validation problem'), { name: 'MongoDocumentValidationError' });
  expect(invokeError(error)).toMatchObject({
    statusCode: 500,
    body: { error: { code: 'INTERNAL_ERROR' } },
  });
});

test('health endpoint reports a disconnected database as degraded', () => {
  vi.spyOn(mongoose.connection, 'readyState', 'get').mockReturnValue(0);
  const res = {
    statusCode: null,
    body: null,
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  health({}, res);
  expect(res.statusCode).toBe(503);
  expect(res.body).toMatchObject({
    success: false,
    data: { status: 'degraded', database: 'disconnected' },
  });
  vi.restoreAllMocks();
});

test('diagnostic logs correlate errors without sensitive messages or request data', () => {
  const wasTest = env.isTest;
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  env.isTest = false;
  try {
    invokeError(
      Object.assign(new Error('mongodb://user:password@db.example/app?token=secret'), {
        name: 'MongoNetworkError',
      }),
      {
        requestId: 'request-id-123',
        method: 'POST',
        baseUrl: '/api',
        route: { path: '/incidents/:id' },
        headers: { authorization: 'Bearer sensitive-token' },
        body: { password: 'sensitive-password' },
      }
    );
    const output = log.mock.calls[0][0];
    expect(JSON.parse(output)).toEqual({
      requestId: 'request-id-123',
      method: 'POST',
      route: '/api/incidents/:id',
      status: 503,
      classification: 'DATABASE_UNAVAILABLE',
    });
    expect(output).not.toMatch(/password|secret|sensitive-token|mongodb:\/\//i);
  } finally {
    env.isTest = wasTest;
    log.mockRestore();
  }
});
