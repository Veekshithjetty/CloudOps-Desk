// End-to-end API workflow: register → create → assign → progress → resolve → history → dashboard
const h = require('./helpers');
const User = require('../src/models/User');
const { app, request, auth } = h;

beforeAll(h.setupDb);
beforeEach(h.resetDb);
afterAll(h.teardownDb);

test('complete incident lifecycle', async () => {
  const admin = await h.makeUser({ role: 'admin', name: 'Admin' });
  const reg = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Riley Engineer', email: 'riley@test.dev', password: 'Passw0rdTest' });
  expect(reg.status).toBe(201);
  const rileyToken = reg.body.data.token;
  const riley = await User.findOne({ email: 'riley@test.dev' });

  const engineers = await request(app).get('/api/users/engineers').set(auth(rileyToken));
  expect(engineers.body.data.map((u) => u.email)).toContain('riley@test.dev');
  expect(engineers.body.data[0].passwordHash).toBeUndefined();

  const created = await request(app)
    .post('/api/incidents')
    .set(auth(rileyToken))
    .send(h.validIncident({ severity: 'Critical' }));
  expect(created.status).toBe(201);
  const id = created.body.data._id;

  expect(
    (
      await request(app)
        .patch(`/api/incidents/${id}/assign`)
        .set(auth(admin.token))
        .send({ assignedTo: String(riley._id) })
    ).status
  ).toBe(200);
  expect(
    (await request(app).patch(`/api/incidents/${id}/status`).set(auth(rileyToken)).send({ status: 'In Progress' })).status
  ).toBe(200);
  const resolved = await request(app)
    .patch(`/api/incidents/${id}/status`)
    .set(auth(rileyToken))
    .send({ status: 'Resolved', resolutionNotes: 'Raised max pool size, restarted workers.' });
  expect(resolved.body.data.status).toBe('Resolved');

  const activity = await request(app).get(`/api/incidents/${id}/activity`).set(auth(rileyToken));
  expect(activity.body.data.map((a) => a.type)).toEqual(['created', 'assigned', 'status_changed', 'resolved']);
  expect(activity.body.data.map((a) => a.user.name)).toEqual(['Riley Engineer', 'Admin', 'Riley Engineer', 'Riley Engineer']);
  expect(activity.body.data.every((a) => a.incident === id)).toBe(true);

  const dash = (await request(app).get('/api/dashboard/stats').set(auth(rileyToken))).body.data;
  expect(dash.totals).toMatchObject({ total: 1, resolved: 1, open: 0, critical: 1, openCritical: 0 });
  expect(dash.averageResolution.resolvedCount).toBe(1);
  expect(dash.recentlyResolved[0]._id).toBe(id);
});
