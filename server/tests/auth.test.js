const jwt = require('jsonwebtoken');
const h = require('./helpers');
const { createApp } = require('../src/app');
const User = require('../src/models/User');

const { app, request } = h;
beforeAll(h.setupDb);
beforeEach(h.resetDb);
afterAll(h.teardownDb);

const reg = { name: 'Test Engineer', email: 'Eng@Example.com', password: 'Passw0rdTest' };

describe('POST /api/auth/register', () => {
  test('registers a user, lowercases email, never returns the hash', async () => {
    const res = await request(app).post('/api/auth/register').send(reg);
    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ email: 'eng@example.com', role: 'engineer' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    const stored = await User.findOne({ email: 'eng@example.com' }).select('+passwordHash');
    expect(stored.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored.passwordHash).not.toContain(reg.password);
  });

  test('rejects duplicate email (case-insensitive)', async () => {
    await request(app).post('/api/auth/register').send(reg);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...reg, email: ' ENG@EXAMPLE.COM ' });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test.each([
    ['short password', { password: 'Ab1' }],
    ['no uppercase', { password: 'password123' }],
    ['no number', { password: 'PasswordOnly' }],
    ['bad email', { email: 'not-an-email' }],
    ['short name', { name: 'A' }],
    ['missing fields', { name: undefined, email: undefined }],
  ])('rejects invalid data: %s', async (_label, patch) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...reg, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  test('cannot self-assign admin role through registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...reg, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('engineer');
    expect((await User.findOne({ email: 'eng@example.com' })).role).toBe('engineer');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(reg));

  test('logs in with valid credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'eng@example.com', password: reg.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toEqual(expect.any(String));
  });

  test('rejects an invalid password and an unknown email with the same message', async () => {
    const bad = await request(app).post('/api/auth/login').send({ email: 'eng@example.com', password: 'WrongPass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });
    expect(bad.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(bad.body.error.message).toBe(unknown.body.error.message);
  });

  test('rejects NoSQL operator injection in the login body', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: { $gt: '' }, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});

describe('authentication middleware', () => {
  test('GET /me returns the current user with a valid token', async () => {
    const { token, user } = await h.makeUser();
    const res = await request(app).get('/api/auth/me').set(h.auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects requests with no token', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  test('rejects a malformed token', async () => {
    const res = await request(app).get('/api/auth/me').set(h.auth('garbage.token.value'));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('rejects a token signed with another secret', async () => {
    const { user } = await h.makeUser();
    const forged = jwt.sign({ sub: String(user._id), role: 'admin' }, 'a-different-secret-entirely-0123456789');
    const res = await request(app).get('/api/auth/me').set(h.auth(forged));
    expect(res.status).toBe(401);
  });

  test('rejects an expired token', async () => {
    const { user } = await h.makeUser();
    const expired = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set(h.auth(expired));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  test('rejects a token whose user was deleted', async () => {
    const { user, token } = await h.makeUser();
    await User.deleteOne({ _id: user._id });
    const res = await request(app).get('/api/auth/me').set(h.auth(token));
    expect(res.status).toBe(401);
  });

  test('role in the token is not trusted: the database role applies', async () => {
    const { user } = await h.makeUser({ role: 'engineer' });
    const token = jwt.sign({ sub: String(user._id), role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    const { data } = await h.createIncident(token).then((d) => ({ data: d }));
    const res = await request(app).delete(`/api/incidents/${data._id}`).set(h.auth(token));
    expect(res.status).toBe(403);
  });
});

describe('profile', () => {
  test('updates name and changes password', async () => {
    const { token, user } = await h.makeUser();
    const upd = await request(app).patch('/api/auth/me').set(h.auth(token)).send({ name: 'New Name' });
    expect(upd.body.data.user.name).toBe('New Name');

    const wrong = await request(app)
      .patch('/api/auth/password')
      .set(h.auth(token))
      .send({ currentPassword: 'nope', newPassword: 'NewPassw0rd1' });
    expect(wrong.status).toBe(400);

    const ok = await request(app)
      .patch('/api/auth/password')
      .set(h.auth(token))
      .send({ currentPassword: h.PASSWORD, newPassword: 'NewPassw0rd1' });
    expect(ok.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'NewPassw0rd1' });
    expect(login.status).toBe(200);
  });
});

describe('rate limiting', () => {
  test('limits repeated auth attempts', async () => {
    const limited = createApp({ authRateLimitMax: 3 });
    const codes = [];
    for (let i = 0; i < 5; i += 1) {
      const r = await request(limited).post('/api/auth/login').send({ email: 'a@b.co', password: 'x' });
      codes.push(r.status);
    }
    expect(codes.slice(0, 3)).toEqual([401, 401, 401]);
    expect(codes.slice(3)).toEqual([429, 429]);
  });
});
