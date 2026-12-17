export const ENVIRONMENTS = ['Development', 'Staging', 'Production'];
export const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
export const STATUSES = ['Open', 'In Progress', 'Resolved'];

// Mirrors the server's transition rules (the server remains the source of truth).
export const STATUS_TRANSITIONS = {
  Open: ['In Progress'],
  'In Progress': ['Open', 'Resolved'],
  Resolved: ['Open'],
};

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'priority', label: 'Priority (highest first)' },
  { value: 'severity_desc', label: 'Severity: high → low' },
  { value: 'severity_asc', label: 'Severity: low → high' },
];

export const SEVERITY_COLORS = { Low: '#94a3b8', Medium: '#f59e0b', High: '#ea580c', Critical: '#dc2626' };
export const STATUS_COLORS = { Open: '#2563eb', 'In Progress': '#7c3aed', Resolved: '#059669' };
export const ENV_COLORS = { Development: '#94a3b8', Staging: '#60a5fa', Production: '#1e40af' };
