const Incident = require('../models/Incident');
const { SEVERITIES, STATUSES, ENVIRONMENTS } = require('../utils/constants');

const TREND_DAYS = 14;
const POPULATE = [
  { path: 'assignedTo', select: 'name email role' },
  { path: 'reporter', select: 'name email role' },
];

const toCounts = (rows, keys) => {
  const map = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => {
    if (r._id in map) map[r._id] = r.count;
  });
  return keys.map((k) => ({ name: k, count: map[k] }));
};

const dayKey = (d) => d.toISOString().slice(0, 10);

async function getStats(user) {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (TREND_DAYS - 1));

  const [facets] = await Incident.aggregate([
    {
      $facet: {
        total: [{ $count: 'n' }],
        bySeverity: [{ $group: { _id: '$severity', count: { $sum: 1 } } }],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byEnvironment: [{ $group: { _id: '$environment', count: { $sum: 1 } } }],
        openCritical: [{ $match: { severity: 'Critical', status: { $ne: 'Resolved' } } }, { $count: 'n' }],
        resolution: [
          { $match: { status: 'Resolved', resolvedAt: { $ne: null } } },
          { $group: { _id: null, avgMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } }, count: { $sum: 1 } } },
        ],
        created: [
          { $match: { createdAt: { $gte: since } } },
          { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC' } }, count: { $sum: 1 } } },
        ],
        resolved: [
          { $match: { resolvedAt: { $gte: since } } },
          {
            $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt', timezone: 'UTC' } }, count: { $sum: 1 } },
          },
        ],
      },
    },
  ]);

  const byStatus = toCounts(facets.byStatus, STATUSES);
  const statusCount = Object.fromEntries(byStatus.map((s) => [s.name, s.count]));
  const bySeverity = toCounts(facets.bySeverity, SEVERITIES);
  const criticalTotal = bySeverity.find((s) => s.name === 'Critical').count;

  const createdMap = Object.fromEntries(facets.created.map((r) => [r._id, r.count]));
  const resolvedMap = Object.fromEntries(facets.resolved.map((r) => [r._id, r.count]));
  const trend = [];
  for (let i = 0; i < TREND_DAYS; i += 1) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = dayKey(d);
    trend.push({ date: key, created: createdMap[key] || 0, resolved: resolvedMap[key] || 0 });
  }

  const avgMs = facets.resolution[0] ? facets.resolution[0].avgMs : null;

  const [recent, recentlyResolved, assignedToMe] = await Promise.all([
    Incident.find().sort({ createdAt: -1, _id: -1 }).limit(5).populate(POPULATE),
    Incident.find({ status: 'Resolved' }).sort({ resolvedAt: -1, _id: -1 }).limit(5).populate(POPULATE),
    Incident.countDocuments({ assignedTo: user._id, status: { $ne: 'Resolved' } }),
  ]);

  return {
    totals: {
      total: facets.total[0] ? facets.total[0].n : 0,
      open: statusCount.Open,
      inProgress: statusCount['In Progress'],
      resolved: statusCount.Resolved,
      critical: criticalTotal,
      openCritical: facets.openCritical[0] ? facets.openCritical[0].n : 0,
      assignedToMe,
    },
    averageResolution: {
      milliseconds: avgMs === null ? null : Math.round(avgMs),
      hours: avgMs === null ? null : Math.round((avgMs / 3600000) * 10) / 10,
      resolvedCount: facets.resolution[0] ? facets.resolution[0].count : 0,
    },
    bySeverity,
    byStatus,
    byEnvironment: toCounts(facets.byEnvironment, ENVIRONMENTS),
    trend,
    recent,
    recentlyResolved,
  };
}

module.exports = { getStats, TREND_DAYS };
