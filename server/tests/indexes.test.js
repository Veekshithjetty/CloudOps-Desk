const h = require('./helpers');
const Incident = require('../src/models/Incident');
const Activity = require('../src/models/Activity');
const { severityRank, priorityScore } = require('../src/utils/priority');

const { auth, app, request } = h;

beforeAll(h.setupDb);
beforeEach(h.resetDb);
afterAll(h.teardownDb);

function planStages(value, stages = [], indexes = []) {
  if (!value || typeof value !== 'object') return { stages, indexes };
  if (typeof value.stage === 'string') stages.push(value.stage);
  if (typeof value.indexName === 'string') indexes.push(value.indexName);
  Object.values(value).forEach((child) => planStages(child, stages, indexes));
  return { stages, indexes };
}

test('executionStats confirm compound indexes support dashboard, list, and activity sort paths', async () => {
  const { user } = await h.makeUser();
  const incidentIds = [];
  const incidents = [];
  const activities = [];
  const now = Date.now();
  for (let i = 0; i < 500; i += 1) {
    const resolved = i % 2 === 0;
    const incidentId = new Incident()._id;
    incidentIds.push(incidentId);
    const severity = i % 3 === 0 ? 'Critical' : 'High';
    const environment = i % 2 === 0 ? 'Production' : 'Staging';
    const createdAt = new Date(now - i * 1000);
    incidents.push({
      _id: incidentId,
      incidentId: `INC-PROFILE-${String(i).padStart(4, '0')}`,
      title: `Profile incident ${i}`,
      description: 'Synthetic incident data for isolated execution plan profiling.',
      service: 'profile-test',
      environment,
      severity,
      severityRank: severityRank(severity),
      priorityScore: priorityScore(severity, environment),
      status: resolved ? 'Resolved' : 'Open',
      resolutionNotes: resolved ? 'Synthetic resolution details for the profile fixture.' : '',
      resolvedAt: resolved ? new Date(now - i * 500) : null,
      reporter: user._id,
      assignedTo: null,
      createdAt,
      updatedAt: createdAt,
      __v: 0,
    });
    activities.push({
      incident: incidentId,
      user: user._id,
      type: 'created',
      details: {},
      createdAt,
    });
  }
  await Incident.collection.insertMany(incidents);
  await Activity.collection.insertMany(activities);

  const plans = await Promise.all([
    Incident.find().sort({ createdAt: -1, _id: -1 }).limit(5).explain('executionStats'),
    Incident.find().sort({ updatedAt: -1, _id: -1 }).limit(5).explain('executionStats'),
    Incident.find({ status: 'Resolved' }).sort({ resolvedAt: -1, _id: -1 }).limit(5).explain('executionStats'),
    Incident.find({ status: 'Open' }).sort({ createdAt: -1, _id: -1 }).limit(10).explain('executionStats'),
    Incident.find({ severity: 'High' }).sort({ createdAt: -1, _id: -1 }).limit(10).explain('executionStats'),
    Incident.find().sort({ priorityScore: -1, createdAt: 1, _id: 1 }).limit(10).explain('executionStats'),
    Activity.find({ incident: incidentIds[0] }).sort({ createdAt: 1, _id: 1 }).explain('executionStats'),
  ]);
  const checked = plans.map((plan) => ({
    ...planStages(plan.queryPlanner.winningPlan),
    docsExamined: plan.executionStats.totalDocsExamined,
    keysExamined: plan.executionStats.totalKeysExamined,
  }));

  expect(checked).toHaveLength(7);
  for (const plan of checked) {
    expect(plan.stages).toContain('IXSCAN');
    expect(plan.stages).not.toContain('SORT');
    expect(plan.docsExamined).toBeLessThanOrEqual(10);
  }
  expect(checked[2].indexes.join(' ')).toContain('status_1_resolvedAt_-1__id_-1');
  expect(checked[6].indexes.join(' ')).toContain('incident_1_createdAt_1__id_1');

  const searchPlan = await Incident.find({ title: /profile/i }).explain('executionStats');
  const searchStages = planStages(searchPlan.queryPlanner.winningPlan);
  expect(searchStages.stages).toContain('COLLSCAN');
  expect(searchPlan.executionStats.totalDocsExamined).toBe(500);
});

test('dashboard recent results use deterministic id tie-breakers', async () => {
  const { token } = await h.makeUser();
  for (let i = 0; i < 6; i += 1) await request(app).post('/api/incidents').set(auth(token)).send(h.validIncident());
  const sameTime = new Date('2025-01-01T00:00:00.000Z');
  await Incident.collection.updateMany({}, { $set: { createdAt: sameTime } });

  const recent = (await request(app).get('/api/dashboard/stats').set(auth(token))).body.data.recent;
  const ids = recent.map((incident) => incident._id);
  expect(ids).toEqual(ids.slice().sort().reverse());
});
