const Incident = require('../models/Incident');
const Activity = require('../models/Activity');
const User = require('../models/User');
const Counter = require('../models/Counter');
const AppError = require('../utils/AppError');
const escapeRegex = require('../utils/escapeRegex');
const { STATUS_TRANSITIONS } = require('../utils/constants');
const activities = require('./activityService');

const POPULATE = [
  { path: 'assignedTo', select: 'name email role' },
  { path: 'reporter', select: 'name email role' },
];

const SORTS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  updated: { updatedAt: -1, _id: -1 },
  priority: { priorityScore: -1, createdAt: 1, _id: 1 },
  severity_desc: { severityRank: -1, createdAt: -1, _id: -1 },
  severity_asc: { severityRank: 1, createdAt: -1, _id: -1 },
};

async function nextIncidentId() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'incident' },
    { $inc: { seq: 1 } },
    { returnDocument: 'after', upsert: true }
  );
  return `INC-${String(counter.seq).padStart(4, '0')}`;
}

const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : null);

function assertCanModify(user, incident) {
  const allowed =
    user.role === 'admin' || idOf(incident.reporter) === String(user._id) || idOf(incident.assignedTo) === String(user._id);
  if (!allowed)
    throw new AppError(403, 'Only an admin, the reporter or the assigned engineer can modify this incident', 'FORBIDDEN');
}

/**
 * Assignment policy:
 *  - admins can assign anyone;
 *  - engineers can claim an unassigned incident for themselves, or hand over
 *    an incident that is currently assigned to them.
 */
function assertCanAssign(user, incident, targetId) {
  if (user.role === 'admin') return;
  const current = idOf(incident && incident.assignedTo);
  const isSelf = String(targetId) === String(user._id);
  if (!current && isSelf) return;
  if (current === String(user._id)) return;
  throw new AppError(
    403,
    'Engineers can only assign unassigned incidents to themselves or reassign incidents assigned to them',
    'FORBIDDEN'
  );
}

async function loadAssignee(id) {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'Assignee not found', 'ASSIGNEE_NOT_FOUND');
  return user;
}

const brief = (u) => (u ? { id: String(u._id), name: u.name } : null);

async function findOrFail(id) {
  const incident = await Incident.findById(id).populate(POPULATE);
  if (!incident) throw new AppError(404, 'Incident not found', 'INCIDENT_NOT_FOUND');
  return incident;
}

async function throwConflictOrNotFound(id) {
  if (!(await Incident.exists({ _id: id }))) throw new AppError(404, 'Incident not found', 'INCIDENT_NOT_FOUND');
  throw new AppError(409, 'Incident was modified by another request; reload and try again', 'CONCURRENT_MODIFICATION');
}

async function saveIncident(incident) {
  try {
    return await incident.save();
  } catch (error) {
    if (error.name !== 'VersionError') throw error;
    await throwConflictOrNotFound(incident._id);
  }
}

async function create(data, user) {
  let assignee = null;
  if (data.assignedTo) {
    assertCanAssign(user, null, data.assignedTo);
    assignee = await loadAssignee(data.assignedTo);
  }
  const incidentId = await nextIncidentId();
  const incident = await Incident.create({
    incidentId,
    title: data.title,
    description: data.description,
    service: data.service,
    environment: data.environment,
    severity: data.severity,
    reporter: user._id,
    assignedTo: assignee ? assignee._id : null,
  });
  await activities.record(incident._id, user._id, 'created', {
    severity: incident.severity,
    environment: incident.environment,
    service: incident.service,
  });
  if (assignee) await activities.record(incident._id, user._id, 'assigned', { from: null, to: brief(assignee) });
  return findOrFail(incident._id);
}

async function list(query, user) {
  const filter = {};
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: rx }, { incidentId: rx }];
  }
  if (query.severity) filter.severity = query.severity;
  if (query.status) filter.status = query.status;
  if (query.environment) filter.environment = query.environment;
  if (query.assignee === 'me') filter.assignedTo = user._id;
  else if (query.assignee === 'unassigned') filter.assignedTo = null;
  else if (query.assignee) filter.assignedTo = query.assignee;

  const skip = (query.page - 1) * query.limit;
  const [items, total] = await Promise.all([
    Incident.find(filter).sort(SORTS[query.sort]).skip(skip).limit(query.limit).populate(POPULATE),
    Incident.countDocuments(filter),
  ]);
  return {
    items,
    meta: { page: query.page, limit: query.limit, total, totalPages: Math.max(1, Math.ceil(total / query.limit)) },
  };
}

async function update(id, data, user) {
  const incident = await findOrFail(id);
  assertCanModify(user, incident);

  if (data.resolutionNotes !== undefined && incident.status !== 'Resolved') {
    throw new AppError(
      400,
      'Resolution notes can only be edited on a resolved incident; resolve it via the status endpoint',
      'INVALID_OPERATION'
    );
  }

  const changes = {};
  let severityChange = null;
  for (const [field, value] of Object.entries(data)) {
    if (incident[field] === value) continue;
    if (field === 'severity') severityChange = { from: incident.severity, to: value };
    else changes[field] = { from: incident[field], to: value };
    incident[field] = value;
  }
  if (incident.status === 'Resolved' && incident.resolutionNotes.length < 10) {
    throw new AppError(400, 'Resolved incidents require resolution notes of at least 10 characters', 'VALIDATION_ERROR');
  }
  if (!severityChange && Object.keys(changes).length === 0) return incident;

  await saveIncident(incident);
  if (severityChange) await activities.record(incident._id, user._id, 'severity_changed', severityChange);
  if (Object.keys(changes).length) await activities.record(incident._id, user._id, 'updated', { changes });
  return findOrFail(incident._id);
}

async function changeStatus(id, { status, resolutionNotes }, user) {
  const incident = await findOrFail(id);
  assertCanModify(user, incident);

  const from = incident.status;
  if (from === status) throw new AppError(400, `Incident is already ${status}`, 'INVALID_TRANSITION');
  if (!STATUS_TRANSITIONS[from].includes(status)) {
    throw new AppError(
      400,
      `Cannot move an incident from ${from} to ${status}. Allowed: ${STATUS_TRANSITIONS[from].join(', ')}`,
      'INVALID_TRANSITION'
    );
  }

  if (status === 'Resolved') {
    if (!resolutionNotes || resolutionNotes.length < 10) {
      throw new AppError(
        400,
        'Resolution notes (at least 10 characters) are required to resolve an incident',
        'VALIDATION_ERROR',
        [{ field: 'resolutionNotes', message: 'Resolution notes must be at least 10 characters' }]
      );
    }
    incident.resolutionNotes = resolutionNotes;
    incident.resolvedAt = new Date();
  } else if (from === 'Resolved') {
    // Reopening clears resolution data (the original notes stay in the activity history).
    incident.resolutionNotes = '';
    incident.resolvedAt = null;
  }
  incident.status = status;
  await saveIncident(incident);

  if (status === 'Resolved') {
    await activities.record(incident._id, user._id, 'resolved', { from, to: status, resolutionNotes });
  } else {
    await activities.record(incident._id, user._id, 'status_changed', { from, to: status });
  }
  return findOrFail(incident._id);
}

async function assign(id, assigneeId, user) {
  const incident = await findOrFail(id);
  assertCanAssign(user, incident, assigneeId);
  const assignee = await loadAssignee(assigneeId);
  const previous = incident.assignedTo;
  if (idOf(previous) === String(assignee._id)) {
    throw new AppError(400, 'Incident is already assigned to this user', 'INVALID_OPERATION');
  }
  incident.assignedTo = assignee._id;
  await saveIncident(incident);
  await activities.record(incident._id, user._id, previous ? 'reassigned' : 'assigned', {
    from: previous ? brief(previous) : null,
    to: brief(assignee),
  });
  return findOrFail(incident._id);
}

async function remove(id, user) {
  if (user.role !== 'admin') throw new AppError(403, 'Only admins can delete incidents', 'FORBIDDEN');
  const incident = await Incident.findById(id);
  if (!incident) throw new AppError(404, 'Incident not found', 'INCIDENT_NOT_FOUND');
  const result = await Incident.deleteOne({ _id: incident._id, __v: incident.__v });
  if (result.deletedCount === 0) await throwConflictOrNotFound(incident._id);
  // Remove dependent history so no orphaned activity records remain.
  await Activity.deleteMany({ incident: incident._id });
}

module.exports = { create, list, update, changeStatus, assign, remove, findOrFail, nextIncidentId };
