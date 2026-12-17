/* Repeatable demo seed. Usage: npm run seed   (refuses to run in production unless --force)
 * All data is synthetic. Demo credentials are for local demonstration ONLY.
 */
const bcrypt = require('bcrypt');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Incident = require('../src/models/Incident');
const Activity = require('../src/models/Activity');
const Counter = require('../src/models/Counter');

const DEMO_PASSWORD = 'Demo@12345';
const USERS = [
  { name: 'Ava Admin', email: 'admin@cloudops.demo', role: 'admin' },
  { name: 'Ravi Kumar', email: 'ravi@cloudops.demo', role: 'engineer' },
  { name: 'Mei Tanaka', email: 'mei@cloudops.demo', role: 'engineer' },
  { name: 'Lucas Meyer', email: 'lucas@cloudops.demo', role: 'engineer' },
  { name: 'Sara Okafor', email: 'sara@cloudops.demo', role: 'engineer' },
];

// [title, service, description, environment, severity]
const TEMPLATES = [
  [
    'Primary database connection pool exhausted',
    'orders-db',
    'Application pods report "too many connections" errors. Connection pool saturated during checkout traffic.',
    'Production',
    'Critical',
  ],
  [
    'Checkout API returning 502 errors',
    'checkout-api',
    'Load balancer shows elevated 502 responses from checkout-api after the latest rollout.',
    'Production',
    'Critical',
  ],
  [
    'Deployment pipeline stuck on image push',
    'ci-runner',
    'The build pipeline hangs on pushing the container image to the registry for over 30 minutes.',
    'Staging',
    'Medium',
  ],
  [
    'High memory utilisation on worker nodes',
    'k8s-workers',
    'Worker nodes sustained above 90% memory; pods are being OOM-killed intermittently.',
    'Production',
    'High',
  ],
  [
    'Expired TLS certificate on internal gateway',
    'api-gateway',
    'The internal gateway certificate expired and downstream services fail TLS verification.',
    'Staging',
    'High',
  ],
  [
    'Slow queries on reporting replica',
    'reports-db',
    'Nightly reports exceed their time window; replica CPU is pinned at 100% during execution.',
    'Production',
    'Medium',
  ],
  [
    'Redis cache evicting hot keys',
    'session-cache',
    'Eviction rate spiked, causing a drop in cache hit ratio and higher latency for session lookups.',
    'Production',
    'High',
  ],
  [
    'Log shipping delayed by 20 minutes',
    'log-pipeline',
    'Logs arrive in the search cluster with a delay, affecting alert accuracy.',
    'Production',
    'Medium',
  ],
  [
    'Feature flag service unreachable from dev cluster',
    'flag-service',
    'Developers cannot evaluate flags; requests to the service time out in the development cluster.',
    'Development',
    'Low',
  ],
  [
    'Disk usage above 85% on build server',
    'ci-runner',
    'Build artefacts are not being pruned; free disk space is steadily decreasing.',
    'Development',
    'Low',
  ],
  [
    'Autoscaler not scaling payment workers',
    'payments-worker',
    'Queue depth is rising but the horizontal autoscaler stays at the minimum replica count.',
    'Production',
    'High',
  ],
  [
    'Failed blue/green switchover in staging',
    'web-frontend',
    'Traffic switch to the green environment failed health checks and rolled back.',
    'Staging',
    'Medium',
  ],
  [
    'DNS resolution failures for internal services',
    'core-dns',
    'Intermittent NXDOMAIN responses for internal service names across multiple namespaces.',
    'Production',
    'Critical',
  ],
  [
    'Message queue backlog growing',
    'notifications-queue',
    'Consumers are lagging; the notification backlog is above 200k messages.',
    'Production',
    'High',
  ],
  [
    'Terraform plan drift detected',
    'infra-core',
    'Scheduled drift detection reports manual changes to security groups in the staging account.',
    'Staging',
    'Low',
  ],
  [
    'Object storage upload latency increased',
    'media-storage',
    'P95 upload latency doubled after the storage class migration.',
    'Production',
    'Medium',
  ],
  [
    'Container registry rate limiting pulls',
    'ci-runner',
    'Pipeline jobs fail with HTTP 429 when pulling base images.',
    'Development',
    'Medium',
  ],
  [
    'Monitoring agent crash loop',
    'metrics-agent',
    'The metrics agent restarts every few minutes on a subset of nodes, causing gaps in dashboards.',
    'Staging',
    'Medium',
  ],
];

// Small deterministic PRNG so seeding is repeatable.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

async function main() {
  if (env.isProd && !process.argv.includes('--force')) {
    throw new Error('Refusing to seed a production database without --force');
  }
  await connectDB(env.mongoUri);
  await Promise.all([User.deleteMany({}), Incident.deleteMany({}), Activity.deleteMany({}), Counter.deleteMany({})]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = await User.insertMany(USERS.map((u) => ({ ...u, passwordHash })));
  const admin = users[0];
  const engineers = users.slice(1);
  const rand = rng(42);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const HOUR = 3600000;
  const now = Date.now();
  const brief = (u) => ({ id: String(u._id), name: u.name });

  const incidents = [];
  const acts = [];
  const COUNT = 42;
  for (let i = 0; i < COUNT; i += 1) {
    const [title, service, description, environment, severity] = TEMPLATES[i % TEMPLATES.length];
    const createdAt = new Date(now - Math.floor((COUNT - i) * ((26 * 24 * HOUR) / COUNT)) - Math.floor(rand() * 5 * HOUR));
    const reporter = pick(users);
    const roll = rand();
    const status = roll < 0.3 ? 'Open' : roll < 0.55 ? 'In Progress' : 'Resolved';
    const assignee = status === 'Open' && rand() < 0.4 ? null : pick(engineers);
    const incidentId = `INC-${String(i + 1).padStart(4, '0')}`;
    const _id = new Incident()._id;
    const inc = {
      _id,
      incidentId,
      title: i >= TEMPLATES.length ? `${title} (recurrence)` : title,
      description,
      service,
      environment,
      severity,
      status,
      assignedTo: assignee ? assignee._id : null,
      reporter: reporter._id,
      createdAt,
      updatedAt: createdAt,
      resolutionNotes: '',
      resolvedAt: null,
    };
    const at = (offsetH) => new Date(createdAt.getTime() + offsetH * HOUR);
    acts.push({ incident: _id, user: reporter._id, type: 'created', details: { severity, environment, service }, createdAt });
    let last = createdAt;
    if (assignee) {
      last = at(0.3);
      acts.push({
        incident: _id,
        user: admin._id,
        type: 'assigned',
        details: { from: null, to: brief(assignee) },
        createdAt: last,
      });
    }
    if (status !== 'Open') {
      last = at(0.8 + rand());
      acts.push({
        incident: _id,
        user: assignee._id,
        type: 'status_changed',
        details: { from: 'Open', to: 'In Progress' },
        createdAt: last,
      });
    }
    if (status === 'Resolved') {
      const hours = Math.round((severity === 'Critical' ? 2 : severity === 'High' ? 6 : 14) * (0.5 + rand() * 1.5) * 10) / 10;
      const resolvedAt = new Date(Math.min(now - HOUR, createdAt.getTime() + hours * HOUR));
      inc.resolvedAt = resolvedAt;
      inc.resolutionNotes = `Root cause identified and fixed on ${service}; verified metrics returned to baseline and added a follow-up task for prevention.`;
      last = resolvedAt;
      acts.push({
        incident: _id,
        user: assignee._id,
        type: 'resolved',
        details: { from: 'In Progress', to: 'Resolved', resolutionNotes: inc.resolutionNotes },
        createdAt: resolvedAt,
      });
    }
    inc.updatedAt = last;
    incidents.push(inc);
  }
  // Pre-validate hooks do not run for insertMany with explicit docs, so compute derived keys here.
  const { severityRank, priorityScore } = require('../src/utils/priority');
  incidents.forEach((i) => {
    i.severityRank = severityRank(i.severity);
    i.priorityScore = priorityScore(i.severity, i.environment);
  });
  await Incident.collection.insertMany(incidents);
  await Activity.collection.insertMany(acts);
  await Counter.create({ _id: 'incident', seq: COUNT });
  await Promise.all([User.syncIndexes(), Incident.syncIndexes(), Activity.syncIndexes()]);

  console.log(`Seeded ${users.length} users, ${incidents.length} incidents, ${acts.length} activities.`);
  console.log(`Demo accounts (password "${DEMO_PASSWORD}"): ${USERS.map((u) => `${u.email} [${u.role}]`).join(', ')}`);
  await disconnectDB();
}

main().catch(async (err) => {
  console.error(`Seed failed: ${err.message}`);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
