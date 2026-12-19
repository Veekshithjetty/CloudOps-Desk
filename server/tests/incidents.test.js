const h = require('./helpers');
const vi = globalThis.vi;
const Incident = require('../src/models/Incident');
const Activity = require('../src/models/Activity');

const { app, request, auth, validIncident, createIncident } = h;
let admin, eng, other;

beforeAll(h.setupDb);
beforeEach(async () => {
  await h.resetDb();
  admin = await h.makeUser({ role: 'admin', name: 'Admin One' });
  eng = await h.makeUser({ name: 'Engineer One' });
  other = await h.makeUser({ name: 'Engineer Two' });
});
afterAll(h.teardownDb);

describe('create', () => {
  test('model validation enforces resolution fields to match incident status', async () => {
    const base = {
      incidentId: 'INC-TEST',
      title: 'Database connection pool exhausted',
      description: 'Orders service cannot obtain database connections under load.',
      service: 'orders-db',
      environment: 'Production',
      severity: 'High',
      reporter: eng.user._id,
    };

    await expect(new Incident({ ...base, status: 'Resolved' }).validate()).rejects.toMatchObject({
      errors: expect.objectContaining({
        resolutionNotes: expect.anything(),
        resolvedAt: expect.anything(),
      }),
    });
    await expect(
      new Incident({
        ...base,
        status: 'Resolved',
        resolutionNotes: 'short',
        resolvedAt: new Date(),
      }).validate()
    ).rejects.toMatchObject({ errors: expect.objectContaining({ resolutionNotes: expect.anything() }) });
    await expect(
      new Incident({
        ...base,
        resolutionNotes: 'Unexpected resolution note',
      }).validate()
    ).rejects.toMatchObject({ errors: expect.objectContaining({ resolutionNotes: expect.anything() }) });
    await expect(
      new Incident({
        ...base,
        resolvedAt: new Date(),
      }).validate()
    ).rejects.toMatchObject({ errors: expect.objectContaining({ resolvedAt: expect.anything() }) });

    await expect(
      new Incident({
        ...base,
        status: 'Resolved',
        resolutionNotes: 'Verified fix and monitored recovery.',
        resolvedAt: new Date(),
      }).validate()
    ).resolves.toBeUndefined();
  });

  test('creates an incident with generated id, defaults and a created activity', async () => {
    const res = await request(app).post('/api/incidents').set(auth(eng.token)).send(validIncident());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      incidentId: 'INC-0001',
      status: 'Open',
      severity: 'High',
      environment: 'Production',
      assignedTo: null,
      resolvedAt: null,
      reporter: { name: 'Engineer One' },
      priorityScore: 350,
      severityRank: 3,
    });
    const second = await createIncident(eng.token);
    expect(second.incidentId).toBe('INC-0002');
    const acts = await Activity.find({ incident: res.body.data._id });
    expect(acts.map((a) => a.type)).toEqual(['created']);
  });

  test('requires authentication', async () => {
    expect((await request(app).post('/api/incidents').send(validIncident())).status).toBe(401);
  });

  test.each([
    ['short title', { title: 'abc' }],
    ['short description', { description: 'short' }],
    ['invalid severity', { severity: 'Urgent' }],
    ['invalid environment', { environment: 'Prod' }],
    ['missing service', { service: undefined }],
    ['invalid assignee id', { assignedTo: 'xyz' }],
  ])('rejects invalid data: %s', async (_l, patch) => {
    const res = await request(app).post('/api/incidents').set(auth(eng.token)).send(validIncident(patch));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('ignores client-supplied status, reporter and id fields', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set(auth(eng.token))
      .send(validIncident({ status: 'Resolved', reporter: other.user._id, incidentId: 'INC-9999' }));
    expect(res.body.data).toMatchObject({ status: 'Open', incidentId: 'INC-0001' });
    expect(res.body.data.reporter._id).toBe(String(eng.user._id));
  });

  test('engineer can self-assign on create but not assign someone else', async () => {
    const mine = await request(app)
      .post('/api/incidents')
      .set(auth(eng.token))
      .send(validIncident({ assignedTo: String(eng.user._id) }));
    expect(mine.status).toBe(201);
    expect(mine.body.data.assignedTo.name).toBe('Engineer One');
    const theirs = await request(app)
      .post('/api/incidents')
      .set(auth(eng.token))
      .send(validIncident({ assignedTo: String(other.user._id) }));
    expect(theirs.status).toBe(403);
  });
});

describe('read', () => {
  test('lists and retrieves incidents', async () => {
    const inc = await createIncident(eng.token);
    const list = await request(app).get('/api/incidents').set(auth(other.token));
    expect(list.status).toBe(200);
    expect(list.body.meta).toMatchObject({ page: 1, total: 1, totalPages: 1 });
    const one = await request(app).get(`/api/incidents/${inc._id}`).set(auth(other.token));
    expect(one.body.data.incidentId).toBe(inc.incidentId);
  });

  test('incident listing uses _id as a deterministic tie-breaker', async () => {
    const first = await createIncident(eng.token);
    const second = await createIncident(eng.token);
    const sameTime = new Date('2025-01-01T00:00:00.000Z');
    await Incident.collection.updateMany({ _id: { $in: [first._id, second._id] } }, { $set: { createdAt: sameTime } });

    const newest = await request(app).get('/api/incidents?sort=newest').set(auth(eng.token));
    const oldest = await request(app).get('/api/incidents?sort=oldest').set(auth(eng.token));
    expect(newest.body.data.map((incident) => incident._id)).toEqual([second._id, first._id]);
    expect(oldest.body.data.map((incident) => incident._id)).toEqual([first._id, second._id]);
  });

  test('activity timeline uses _id as a deterministic tie-breaker', async () => {
    const incident = await createIncident(eng.token);
    await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .set(auth(eng.token))
      .send({ status: 'In Progress' });
    await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .set(auth(eng.token))
      .send({ title: 'Updated database incident title' });
    const sameTime = new Date('2025-01-01T00:00:00.000Z');
    await Activity.collection.updateMany({ incident: incident._id }, { $set: { createdAt: sameTime } });

    const timeline = await request(app).get(`/api/incidents/${incident._id}/activity`).set(auth(eng.token));
    expect(timeline.body.data.map((activity) => activity._id)).toEqual(
      timeline.body.data.map((activity) => activity._id).slice().sort()
    );
  });

  test('returns 400 for an invalid identifier and 404 for a missing incident', async () => {
    const bad = await request(app).get('/api/incidents/not-an-id').set(auth(eng.token));
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_ID');
    const missing = await request(app).get('/api/incidents/64b7f0f0f0f0f0f0f0f0f0f0').set(auth(eng.token));
    expect(missing.status).toBe(404);
  });

  test('unknown routes return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});

describe('update', () => {
  test('reporter updates fields; activity records updated and severity_changed with diffs', async () => {
    const inc = await createIncident(eng.token);
    const res = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(eng.token))
      .send({ title: 'Connection pool exhausted (v2)', severity: 'Critical' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ severity: 'Critical', severityRank: 4, priorityScore: 450 });
    const acts = (await request(app).get(`/api/incidents/${inc._id}/activity`).set(auth(eng.token))).body.data;
    const types = acts.map((a) => a.type);
    expect(types).toEqual(expect.arrayContaining(['created', 'severity_changed', 'updated']));
    expect(acts.find((a) => a.type === 'severity_changed').details).toEqual({ from: 'High', to: 'Critical' });
    expect(acts.find((a) => a.type === 'updated').details.changes.title.to).toBe('Connection pool exhausted (v2)');
  });

  test('a no-op update records nothing', async () => {
    const inc = await createIncident(eng.token);
    await request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({ title: inc.title });
    expect(await Activity.countDocuments({ incident: inc._id })).toBe(1);
  });

  test('status cannot be changed through the generic update', async () => {
    const inc = await createIncident(eng.token);
    const res = await request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({ status: 'Resolved' });
    expect(res.status).toBe(400); // no recognised fields left
    expect((await Incident.findById(inc._id)).status).toBe('Open');
  });

  test('empty update and invalid values are rejected', async () => {
    const inc = await createIncident(eng.token);
    expect((await request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({})).status).toBe(400);
    expect((await request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({ severity: 'Nope' })).status).toBe(
      400
    );
  });

  test('an unrelated engineer cannot modify; admin can', async () => {
    const inc = await createIncident(eng.token);
    const denied = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(other.token))
      .send({ title: 'Hijacked title here' });
    expect(denied.status).toBe(403);
    const ok = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(admin.token))
      .send({ title: 'Admin updated title' });
    expect(ok.status).toBe(200);
  });

  test('unrelated engineer cannot modify, change status, assign, or delete an incident', async () => {
    const inc = await createIncident(eng.token, { assignedTo: String(eng.user._id) });
    const p = `/api/incidents/${inc._id}`;
    const results = await Promise.all([
      request(app).patch(p).set(auth(other.token)).send({ title: 'Unauthorized title change' }),
      request(app).patch(`${p}/status`).set(auth(other.token)).send({ status: 'In Progress' }),
      request(app).patch(`${p}/assign`).set(auth(other.token)).send({ assignedTo: String(other.user._id) }),
      request(app).delete(p).set(auth(other.token)),
    ]);

    expect(results.map((result) => result.status)).toEqual([403, 403, 403, 403]);
    expect(await Incident.findById(inc._id)).toMatchObject({
      title: inc.title,
      status: 'Open',
      assignedTo: eng.user._id,
    });
    expect(await Activity.countDocuments({ incident: inc._id })).toBe(2);
  });

  test('concurrent generic updates reject the stale write instead of overwriting newer fields', async () => {
    const inc = await createIncident(eng.token);
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const originalSave = Incident.prototype.save;
    const saveSpy = vi.spyOn(Incident.prototype, 'save').mockImplementation(async function (...args) {
      arrivals += 1;
      if (arrivals === 2) release();
      await gate;
      return originalSave.apply(this, args);
    });

    try {
      const results = await Promise.all([
        request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({ title: 'Updated incident title' }),
        request(app)
          .patch(`/api/incidents/${inc._id}`)
          .set(auth(eng.token))
          .send({ description: 'Updated description after review by the service team.' }),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
      expect(results.find((result) => result.status === 409).body.error.code).toBe('CONCURRENT_MODIFICATION');
      const current = await Incident.findById(inc._id);
      expect([inc.title, 'Updated incident title']).toContain(current.title);
      expect([inc.description, 'Updated description after review by the service team.']).toContain(current.description);
      expect(await Activity.countDocuments({ incident: inc._id, type: 'updated' })).toBe(1);
    } finally {
      saveSpy.mockRestore();
    }
  });

  test('resolution notes can only be edited on resolved incidents', async () => {
    const inc = await createIncident(eng.token);
    const res = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(eng.token))
      .send({ resolutionNotes: 'Should not be allowed here' });
    expect(res.status).toBe(400);
  });
});

describe('delete', () => {
  test('admin deletes an incident and its activity history', async () => {
    const inc = await createIncident(eng.token);
    expect(await Activity.countDocuments({ incident: inc._id })).toBeGreaterThan(0);
    const res = await request(app).delete(`/api/incidents/${inc._id}`).set(auth(admin.token));
    expect(res.status).toBe(200);
    expect(await Incident.countDocuments()).toBe(0);
    expect(await Activity.countDocuments()).toBe(0);
    expect((await request(app).get(`/api/incidents/${inc._id}`).set(auth(admin.token))).status).toBe(404);
  });

  test('engineers (even the reporter) cannot delete; missing and invalid ids handled', async () => {
    const inc = await createIncident(eng.token);
    expect((await request(app).delete(`/api/incidents/${inc._id}`).set(auth(eng.token))).status).toBe(403);
    expect(await Incident.countDocuments()).toBe(1);
    expect((await request(app).delete('/api/incidents/64b7f0f0f0f0f0f0f0f0f0f0').set(auth(admin.token))).status).toBe(404);
    expect((await request(app).delete('/api/incidents/bad').set(auth(admin.token))).status).toBe(400);
  });
});

describe('assignment', () => {
  test('admin assigns then reassigns; both recorded with from/to', async () => {
    const inc = await createIncident(eng.token);
    const a1 = await request(app)
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(auth(admin.token))
      .send({ assignedTo: String(eng.user._id) });
    expect(a1.status).toBe(200);
    expect(a1.body.data.assignedTo.name).toBe('Engineer One');
    const a2 = await request(app)
      .patch(`/api/incidents/${inc._id}/assign`)
      .set(auth(admin.token))
      .send({ assignedTo: String(other.user._id) });
    expect(a2.body.data.assignedTo.name).toBe('Engineer Two');
    const acts = (await request(app).get(`/api/incidents/${inc._id}/activity`).set(auth(admin.token))).body.data;
    const assigns = acts.filter((a) => ['assigned', 'reassigned'].includes(a.type));
    expect(assigns.map((a) => a.type)).toEqual(['assigned', 'reassigned']);
    expect(assigns[1].details).toMatchObject({ from: { name: 'Engineer One' }, to: { name: 'Engineer Two' } });
    expect(assigns[1].user.name).toBe('Admin One');
  });

  test('rejects unknown assignee, malformed id and no-op reassignment', async () => {
    const inc = await createIncident(eng.token);
    const p = `/api/incidents/${inc._id}/assign`;
    expect((await request(app).patch(p).set(auth(admin.token)).send({ assignedTo: '64b7f0f0f0f0f0f0f0f0f0f0' })).status).toBe(
      404
    );
    expect((await request(app).patch(p).set(auth(admin.token)).send({ assignedTo: 'nope' })).status).toBe(400);
    await request(app)
      .patch(p)
      .set(auth(admin.token))
      .send({ assignedTo: String(eng.user._id) });
    expect(
      (
        await request(app)
          .patch(p)
          .set(auth(admin.token))
          .send({ assignedTo: String(eng.user._id) })
      ).status
    ).toBe(400);
  });

  test('engineer rules: may claim unassigned for self, not assign others, and the assignee may hand over', async () => {
    const inc = await createIncident(eng.token);
    const p = `/api/incidents/${inc._id}/assign`;
    expect(
      (
        await request(app)
          .patch(p)
          .set(auth(eng.token))
          .send({ assignedTo: String(other.user._id) })
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(p)
          .set(auth(eng.token))
          .send({ assignedTo: String(eng.user._id) })
      ).status
    ).toBe(200);
    // other engineer cannot steal it
    expect(
      (
        await request(app)
          .patch(p)
          .set(auth(other.token))
          .send({ assignedTo: String(other.user._id) })
      ).status
    ).toBe(403);
    // current assignee can hand over
    expect(
      (
        await request(app)
          .patch(p)
          .set(auth(eng.token))
          .send({ assignedTo: String(other.user._id) })
      ).status
    ).toBe(200);
  });

  test('concurrent engineer handover and admin assignment conflict on stale incident version', async () => {
    const inc = await createIncident(eng.token, { assignedTo: String(eng.user._id) });
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const originalSave = Incident.prototype.save;
    const saveSpy = vi.spyOn(Incident.prototype, 'save').mockImplementation(async function (...args) {
      arrivals += 1;
      if (arrivals === 2) release();
      await gate;
      return originalSave.apply(this, args);
    });

    try {
      const results = await Promise.all([
        request(app)
          .patch(`/api/incidents/${inc._id}/assign`)
          .set(auth(eng.token))
          .send({ assignedTo: String(other.user._id) }),
        request(app)
          .patch(`/api/incidents/${inc._id}/assign`)
          .set(auth(admin.token))
          .send({ assignedTo: String(admin.user._id) }),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
      expect(results.find((result) => result.status === 409).body.error.code).toBe('CONCURRENT_MODIFICATION');
      expect(await Activity.countDocuments({ incident: inc._id, type: 'reassigned' })).toBe(1);
    } finally {
      saveSpy.mockRestore();
    }
  });

  test('"my incidents" filter returns only incidents assigned to the caller', async () => {
    const a = await createIncident(eng.token);
    await createIncident(eng.token);
    await request(app)
      .patch(`/api/incidents/${a._id}/assign`)
      .set(auth(admin.token))
      .send({ assignedTo: String(other.user._id) });
    const mine = await request(app).get('/api/incidents?assignee=me').set(auth(other.token));
    expect(mine.body.data.map((i) => i._id)).toEqual([a._id]);
    const none = await request(app).get('/api/incidents?assignee=me').set(auth(eng.token));
    expect(none.body.data).toHaveLength(0);
  });
});

describe('status transitions and resolution', () => {
  const status = (id, token, body) => request(app).patch(`/api/incidents/${id}/status`).set(auth(token)).send(body);

  test('Open → In Progress → Resolved records history and sets resolvedAt', async () => {
    const inc = await createIncident(eng.token);
    const ip = await status(inc._id, eng.token, { status: 'In Progress' });
    expect(ip.body.data.status).toBe('In Progress');
    const res = await status(inc._id, eng.token, {
      status: 'Resolved',
      resolutionNotes: 'Increased pool size and restarted pods.',
    });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('Resolved');
    expect(res.body.data.resolvedAt).toEqual(expect.any(String));
    expect(res.body.data.resolutionNotes).toMatch(/pool size/);
    const acts = (await request(app).get(`/api/incidents/${inc._id}/activity`).set(auth(eng.token))).body.data;
    expect(acts.map((a) => a.type)).toEqual(['created', 'status_changed', 'resolved']);
    // chronological order
    const times = acts.map((a) => new Date(a.createdAt).getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  test('rejects skipping In Progress, same-status changes and invalid statuses', async () => {
    const inc = await createIncident(eng.token);
    const skip = await status(inc._id, eng.token, { status: 'Resolved', resolutionNotes: 'Trying to skip the step.' });
    expect(skip.status).toBe(400);
    expect(skip.body.error.code).toBe('INVALID_TRANSITION');
    expect((await status(inc._id, eng.token, { status: 'Open' })).status).toBe(400);
    expect((await status(inc._id, eng.token, { status: 'Closed' })).status).toBe(400);
  });

  test('resolving requires resolution notes', async () => {
    const inc = await createIncident(eng.token);
    await status(inc._id, eng.token, { status: 'In Progress' });
    expect((await status(inc._id, eng.token, { status: 'Resolved' })).status).toBe(400);
    expect((await status(inc._id, eng.token, { status: 'Resolved', resolutionNotes: 'short' })).status).toBe(400);
    expect((await Incident.findById(inc._id)).status).toBe('In Progress');
  });

  test('reopening clears resolution data; resolved notes stay editable', async () => {
    const inc = await createIncident(eng.token);
    await status(inc._id, eng.token, { status: 'In Progress' });
    await status(inc._id, eng.token, { status: 'Resolved', resolutionNotes: 'Rolled back the faulty deployment.' });
    const edit = await request(app)
      .patch(`/api/incidents/${inc._id}`)
      .set(auth(eng.token))
      .send({ resolutionNotes: 'Rolled back deployment v42 and added a canary.' });
    expect(edit.status).toBe(200);
    const reopened = await status(inc._id, eng.token, { status: 'Open' });
    expect(reopened.body.data).toMatchObject({ status: 'Open', resolvedAt: null, resolutionNotes: '' });
  });

  test('unrelated engineers cannot change status', async () => {
    const inc = await createIncident(eng.token);
    expect((await status(inc._id, other.token, { status: 'In Progress' })).status).toBe(403);
  });

  test('conflicting concurrent status transitions reject the stale write', async () => {
    const inc = await createIncident(eng.token);
    await status(inc._id, eng.token, { status: 'In Progress' });
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const originalSave = Incident.prototype.save;
    const saveSpy = vi.spyOn(Incident.prototype, 'save').mockImplementation(async function (...args) {
      arrivals += 1;
      if (arrivals === 2) release();
      await gate;
      return originalSave.apply(this, args);
    });

    try {
      const results = await Promise.all([
        status(inc._id, eng.token, {
          status: 'Resolved',
          resolutionNotes: 'Applied the connection pool fix.',
        }),
        status(inc._id, admin.token, { status: 'Open' }),
      ]);

      expect(results.map((result) => result.status).sort()).toEqual([200, 409]);
      expect(results.find((result) => result.status === 409).body.error.code).toBe('CONCURRENT_MODIFICATION');
      expect(await Activity.countDocuments({ incident: inc._id })).toBe(3);
    } finally {
      saveSpy.mockRestore();
    }
  });

  test('delete and update racing on the same version cannot both succeed', async () => {
    const inc = await createIncident(eng.token);
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const waitForRace = async () => {
      arrivals += 1;
      if (arrivals === 2) release();
      await gate;
    };
    const originalSave = Incident.prototype.save;
    const originalDeleteOne = Incident.deleteOne;
    const saveSpy = vi.spyOn(Incident.prototype, 'save').mockImplementation(async function (...args) {
      await waitForRace();
      return originalSave.apply(this, args);
    });
    const deleteSpy = vi.spyOn(Incident, 'deleteOne').mockImplementation(async function (...args) {
      await waitForRace();
      return originalDeleteOne.apply(this, args);
    });

    try {
      const results = await Promise.all([
        request(app).patch(`/api/incidents/${inc._id}`).set(auth(eng.token)).send({ title: 'Updated incident title' }),
        request(app).delete(`/api/incidents/${inc._id}`).set(auth(admin.token)),
      ]);

      const successes = results.filter((result) => result.status === 200);
      const conflicts = results.filter((result) => result.status !== 200);
      expect(successes).toHaveLength(1);
      expect(conflicts).toHaveLength(1);
      expect([404, 409]).toContain(conflicts[0].status);
      if (results[0].status === 200) {
        expect(await Incident.exists({ _id: inc._id })).toBeTruthy();
      } else {
        expect(await Incident.exists({ _id: inc._id })).toBeFalsy();
      }
    } finally {
      saveSpy.mockRestore();
      deleteSpy.mockRestore();
    }
  });
});
