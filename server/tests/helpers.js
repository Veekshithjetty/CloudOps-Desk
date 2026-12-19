const bcrypt = require('bcrypt');
const request = require('supertest');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');
const Activity = require('../src/models/Activity');
const Counter = require('../src/models/Counter');
const { signToken } = require('../src/middleware/auth');

const app = createApp();
const PASSWORD = 'Passw0rdTest';

function assertTestDatabase() {
  let database;
  try {
    database = decodeURIComponent(new URL(env.testMongoUri).pathname.slice(1));
  } catch (_error) {
    throw new Error('Tests require a valid test MongoDB URI');
  }
  if (!/(^|[_-])test$/i.test(database)) {
    throw new Error('Tests may only use a MongoDB database name ending in _test or -test');
  }
}

async function setupDb() {
  assertTestDatabase();
  await connectDB(env.testMongoUri);
  await Promise.all([User, Incident, Activity].map((m) => m.syncIndexes()));
}
async function resetDb() {
  assertTestDatabase();
  await Promise.all([User.deleteMany({}), Incident.deleteMany({}), Activity.deleteMany({}), Counter.deleteMany({})]);
}
async function teardownDb() {
  await resetDb();
  await disconnectDB();
}

async function makeUser(overrides = {}) {
  const n = Math.random().toString(36).slice(2, 8);
  const user = await User.create({
    name: overrides.name || `User ${n}`,
    email: overrides.email || `user_${n}@test.dev`,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    role: overrides.role || 'engineer',
  });
  return { user, token: signToken(user) };
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const validIncident = (o = {}) => ({
  title: 'Database connection pool exhausted',
  description: 'Orders service cannot obtain database connections under load.',
  service: 'orders-db',
  environment: 'Production',
  severity: 'High',
  ...o,
});

async function createIncident(token, overrides) {
  const res = await request(app).post('/api/incidents').set(auth(token)).send(validIncident(overrides));
  if (res.status !== 201) throw new Error(`createIncident failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

module.exports = { app, request, setupDb, resetDb, teardownDb, makeUser, auth, validIncident, createIncident, PASSWORD };
