const ROLES = ['admin', 'engineer'];
const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const STATUSES = ['Open', 'In Progress', 'Resolved'];

// Allowed status transitions. Anything not listed is rejected.
const STATUS_TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Open', 'Resolved'],
  Resolved: ['Open'], // reopen
};

const ACTIVITY_TYPES = ['created', 'updated', 'severity_changed', 'status_changed', 'assigned', 'reassigned', 'resolved'];

module.exports = { ROLES, ENVIRONMENTS, SEVERITIES, STATUSES, STATUS_TRANSITIONS, ACTIVITY_TYPES };
