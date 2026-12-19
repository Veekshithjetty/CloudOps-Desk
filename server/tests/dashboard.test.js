const mongoose = require('mongoose');
const h = require('./helpers');
const Incident = require('../src/models/Incident');
const { app, request, auth, createIncident } = h;

beforeAll(h.setupDb);
beforeEach(h.resetDb);
afterAll(h.teardownDb);

const stats = (token) => request(app).get('/api/dashboard/stats').set(auth(token));

test('requires authentication', async () => {
  expect((await request(app).get('/api/dashboard/stats')).status).toBe(401);
});

test('empty database returns zeros, null average and a full trend series', async () => {
  const { token } = await h.makeUser();
  const res = await stats(token);
  expect(res.status).toBe(200);
  const d = res.body.data;
  expect(d.totals).toEqual({ total: 0, open: 0, inProgress: 0, resolved: 0, critical: 0, openCritical: 0, assignedToMe: 0 });
  expect(d.averageResolution).toEqual({ milliseconds: null, hours: null, resolvedCount: 0 });
  expect(d.bySeverity.map((s) => s.count)).toEqual([0, 0, 0, 0]);
  expect(d.byStatus).toHaveLength(3);
  expect(d.byEnvironment).toHaveLength(3);
  expect(d.trend).toHaveLength(14);
  expect(d.recent).toEqual([]);
  expect(d.recentlyResolved).toEqual([]);
});

test('computes counts, distributions, trend and average resolution from real records', async () => {
  const eng = await h.makeUser();
  const a = await createIncident(eng.token, { severity: 'Critical', environment: 'Production' });
  const b = await createIncident(eng.token, { severity: 'High', environment: 'Staging' });
  const c = await createIncident(eng.token, { severity: 'Low', environment: 'Development' });
  await createIncident(eng.token, { severity: 'Critical', environment: 'Production' });

  const setStatus = (id, body) => request(app).patch(`/api/incidents/${id}/status`).set(auth(eng.token)).send(body);
  await setStatus(a._id, { status: 'In Progress' });
  await setStatus(a._id, { status: 'Resolved', resolutionNotes: 'Fixed by scaling the pool.' });
  await setStatus(b._id, { status: 'In Progress' });
  await setStatus(c._id, { status: 'In Progress' });
  await setStatus(c._id, { status: 'Resolved', resolutionNotes: 'Cleared the stale cache entries.' });

  // Pin resolution times to known durations: a = 2h, c = 4h → average 3h
  const H = 3600000;
  const base = Date.now() - 24 * H;
  await Incident.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(a._id) },
    { $set: { createdAt: new Date(base), resolvedAt: new Date(base + 2 * H) } }
  );
  await Incident.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(c._id) },
    { $set: { createdAt: new Date(base), resolvedAt: new Date(base + 4 * H) } }
  );

  const d = (await stats(eng.token)).body.data;
  expect(d.totals).toMatchObject({ total: 4, open: 1, inProgress: 1, resolved: 2, critical: 2, openCritical: 1 });
  expect(d.bySeverity).toEqual([
    { name: 'Low', count: 1 },
    { name: 'Medium', count: 0 },
    { name: 'High', count: 1 },
    { name: 'Critical', count: 2 },
  ]);
  expect(d.byStatus).toEqual([
    { name: 'Open', count: 1 },
    { name: 'In Progress', count: 1 },
    { name: 'Resolved', count: 2 },
  ]);
  expect(d.byEnvironment).toEqual([
    { name: 'Development', count: 1 },
    { name: 'Staging', count: 1 },
    { name: 'Production', count: 2 },
  ]);
  expect(d.averageResolution).toEqual({ milliseconds: 3 * H, hours: 3, resolvedCount: 2 });
  expect(d.recent).toHaveLength(4);
  expect(d.recentlyResolved.map((i) => i._id).sort()).toEqual([a._id, c._id].sort());
  expect(d.trend.reduce((s, t) => s + t.created, 0)).toBeGreaterThanOrEqual(2); // two incidents were back-dated, two are today
  expect(d.trend[13].created).toBe(2);
});

test('assignedToMe counts only unresolved incidents assigned to the caller', async () => {
  const admin = await h.makeUser({ role: 'admin' });
  const eng = await h.makeUser();
  const a = await createIncident(eng.token);
  await createIncident(eng.token);
  await request(app)
    .patch(`/api/incidents/${a._id}/assign`)
    .set(auth(admin.token))
    .send({ assignedTo: String(eng.user._id) });
  expect((await stats(eng.token)).body.data.totals.assignedToMe).toBe(1);
  expect((await stats(admin.token)).body.data.totals.assignedToMe).toBe(0);
});

test('resolution metrics track status and resolution fields through resolve and reopen', async () => {
  const eng = await h.makeUser();
  const incident = await createIncident(eng.token);
  const changeStatus = (status, resolutionNotes) =>
    request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .set(auth(eng.token))
      .send({ status, resolutionNotes });

  await changeStatus('In Progress');
  const resolved = await changeStatus('Resolved', 'Fixed and monitored the database connection pool.');
  expect(resolved.status).toBe(200);
  const afterResolve = (await stats(eng.token)).body.data;
  expect(afterResolve.totals.resolved).toBe(1);
  expect(afterResolve.averageResolution.resolvedCount).toBe(1);
  expect(afterResolve.averageResolution.milliseconds).toEqual(expect.any(Number));

  const reopened = await changeStatus('Open');
  expect(reopened.body.data).toMatchObject({ status: 'Open', resolvedAt: null, resolutionNotes: '' });
  const afterReopen = (await stats(eng.token)).body.data;
  expect(afterReopen.totals.resolved).toBe(0);
  expect(afterReopen.averageResolution).toEqual({ milliseconds: null, hours: null, resolvedCount: 0 });
});
