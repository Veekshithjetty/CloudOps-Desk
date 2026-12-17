const { z } = require('zod');
const { trimmed, objectId } = require('./common');
const { ENVIRONMENTS, SEVERITIES, STATUSES } = require('../utils/constants');

const environment = z.enum(ENVIRONMENTS, {
  errorMap: () => ({ message: `Environment must be one of: ${ENVIRONMENTS.join(', ')}` }),
});
const severity = z.enum(SEVERITIES, { errorMap: () => ({ message: `Severity must be one of: ${SEVERITIES.join(', ')}` }) });
const status = z.enum(STATUSES, { errorMap: () => ({ message: `Status must be one of: ${STATUSES.join(', ')}` }) });

const create = z.object({
  title: trimmed(5, 140, 'Title'),
  description: trimmed(10, 5000, 'Description'),
  service: trimmed(2, 80, 'Affected service'),
  environment,
  severity,
  assignedTo: objectId.nullable().optional(),
});

// status is intentionally absent: status changes go through PATCH /:id/status
const update = z
  .object({
    title: trimmed(5, 140, 'Title'),
    description: trimmed(10, 5000, 'Description'),
    service: trimmed(2, 80, 'Affected service'),
    environment,
    severity,
    resolutionNotes: trimmed(0, 3000, 'Resolution notes'),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

const changeStatus = z.object({
  status,
  resolutionNotes: z.string().trim().max(3000).optional(),
});

const assign = z.object({ assignedTo: objectId });

const SORTS = ['newest', 'oldest', 'updated', 'priority', 'severity_desc', 'severity_asc'];

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  severity: severity.optional(),
  status: status.optional(),
  environment: environment.optional(),
  // an ObjectId, "me" or "unassigned"
  assignee: z.union([objectId, z.literal('me'), z.literal('unassigned')]).optional(),
  sort: z.enum(SORTS).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = { create, update, changeStatus, assign, listQuery, SORTS };
