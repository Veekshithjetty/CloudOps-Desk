const h = require('./helpers');
const { app, request } = h;

beforeAll(h.setupDb);
afterAll(h.teardownDb);

test('health endpoint reports database status', async () => {
  const res = await request(app).get('/api/health');
  expect(res.status).toBe(200);
  expect(res.body.data).toMatchObject({ status: 'ok', database: 'connected' });
});

test('security headers are set and x-powered-by is hidden', async () => {
  const res = await request(app).get('/api/health');
  expect(res.headers['x-content-type-options']).toBe('nosniff');
  expect(res.headers['x-powered-by']).toBeUndefined();
  expect(res.headers['content-security-policy']).toBeDefined();
});

test('CORS only allows configured origins', async () => {
  const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
  expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
  expect(bad.headers['access-control-allow-origin']).toBeUndefined();
});

test('malformed JSON returns a safe 400', async () => {
  const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": ');
  expect(res.status).toBe(400);
  expect(res.body.error.code).toBe('INVALID_JSON');
});

test('oversized bodies are rejected', async () => {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'a@b.co', password: 'x'.repeat(80000) });
  expect(res.status).toBe(413);
});

test('sanitizer strips operator keys', () => {
  const { clean } = require('../src/middleware/sanitize');
  expect(clean({ a: { $gt: 1, b: 2 }, 'x.y': 3, ok: [{ $where: 'x', k: 1 }] })).toEqual({ a: { b: 2 }, ok: [{ k: 1 }] });
});
