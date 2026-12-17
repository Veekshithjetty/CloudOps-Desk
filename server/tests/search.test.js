const h = require('./helpers');
const { app, request, auth, createIncident } = h;
let admin, eng;

beforeAll(async () => {
  await h.setupDb();
  await h.resetDb();
  admin = await h.makeUser({ role: 'admin' });
  eng = await h.makeUser({ name: 'Searcher' });
  const rows = [
    { title: 'Payment gateway timeouts', severity: 'Critical', environment: 'Production', service: 'payments' },
    { title: 'Staging deploy failure', severity: 'Medium', environment: 'Staging', service: 'web' },
    { title: 'Dev cache flush needed', severity: 'Low', environment: 'Development', service: 'cache' },
    { title: 'Search index lagging behind', severity: 'High', environment: 'Production', service: 'search' },
    { title: 'High cpu on staging workers', severity: 'High', environment: 'Staging', service: 'workers' },
    { title: 'Payment webhook retries failing', severity: 'Low', environment: 'Production', service: 'payments' },
  ];
  for (const r of rows) await createIncident(eng.token, r);
  // INC-0002 moves to In Progress and gets assigned
  const list = (await request(app).get('/api/incidents?sort=oldest').set(auth(eng.token))).body.data;
  await request(app).patch(`/api/incidents/${list[1]._id}/status`).set(auth(admin.token)).send({ status: 'In Progress' });
  await request(app)
    .patch(`/api/incidents/${list[1]._id}/assign`)
    .set(auth(admin.token))
    .send({ assignedTo: String(eng.user._id) });
});
afterAll(h.teardownDb);

const get = (qs) => request(app).get(`/api/incidents${qs}`).set(auth(eng.token));
const titles = (res) => res.body.data.map((i) => i.title);

test('search by title is case-insensitive and partial', async () => {
  const res = await get('?q=PAYMENT');
  expect(titles(res).sort()).toEqual(['Payment gateway timeouts', 'Payment webhook retries failing']);
});
test('search by incident identifier', async () => {
  expect(titles(await get('?q=INC-0004'))).toEqual(['Search index lagging behind']);
  expect(titles(await get('?q=inc-0004'))).toEqual(['Search index lagging behind']);
});
test('regex metacharacters in search are treated literally', async () => {
  const res = await get(`?q=${encodeURIComponent('.*')}`);
  expect(res.status).toBe(200);
  expect(res.body.data).toHaveLength(0);
});
test('empty result set is a normal response', async () => {
  const res = await get('?q=zzzznothing');
  expect(res.body).toMatchObject({ success: true, data: [], meta: { total: 0, totalPages: 1 } });
});
test('filter by severity, status, environment, assignee', async () => {
  expect(titles(await get('?severity=High')).sort()).toEqual(['High cpu on staging workers', 'Search index lagging behind']);
  expect(titles(await get('?status=In Progress'))).toEqual(['Staging deploy failure']);
  expect((await get('?environment=Production')).body.meta.total).toBe(3);
  expect(titles(await get(`?assignee=${eng.user._id}`))).toEqual(['Staging deploy failure']);
  expect((await get('?assignee=unassigned')).body.meta.total).toBe(5);
});
test('filters combine', async () => {
  expect(titles(await get('?environment=Production&severity=Low'))).toEqual(['Payment webhook retries failing']);
});
test('pagination returns correct slices and metadata', async () => {
  const p1 = await get('?limit=4&page=1&sort=oldest');
  const p2 = await get('?limit=4&page=2&sort=oldest');
  expect(p1.body.meta).toEqual({ page: 1, limit: 4, total: 6, totalPages: 2 });
  expect(p1.body.data).toHaveLength(4);
  expect(p2.body.data).toHaveLength(2);
  expect(p2.body.data[0].incidentId).toBe('INC-0005');
  expect((await get('?page=9')).body.data).toHaveLength(0);
});
test('sort by date', async () => {
  expect((await get('?sort=oldest')).body.data[0].incidentId).toBe('INC-0001');
  expect((await get('?sort=newest')).body.data[0].incidentId).toBe('INC-0006');
});
test('sort by severity and by priority (Critical first, Production breaks ties)', async () => {
  const sev = (await get('?sort=severity_desc')).body.data.map((i) => i.severity);
  expect(sev).toEqual(['Critical', 'High', 'High', 'Medium', 'Low', 'Low']);
  const asc = (await get('?sort=severity_asc')).body.data.map((i) => i.severity);
  expect(asc[0]).toBe('Low');
  const pr = (await get('?sort=priority')).body.data;
  expect(pr.map((i) => i.title).slice(0, 3)).toEqual([
    'Payment gateway timeouts',
    'Search index lagging behind',
    'High cpu on staging workers',
  ]);
  // Production High (350) outranks Staging High (300) but never Critical (400+)
  expect(pr.map((i) => i.priorityScore)).toEqual([450, 350, 300, 200, 150, 100]);
});
test('invalid query values and operator injection are rejected', async () => {
  expect((await get('?severity=Nope')).status).toBe(400);
  expect((await get('?sort=bogus')).status).toBe(400);
  expect((await get('?limit=1000')).status).toBe(400);
  expect((await get('?page=0')).status).toBe(400);
  expect((await get('?status[$ne]=Open')).status).toBe(400);
  expect((await get('?assignee=bad')).status).toBe(400);
});
