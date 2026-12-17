const { z } = require('zod');

const trimmed = (min, max, label) =>
  z
    .string({ required_error: `${label} is required`, invalid_type_error: `${label} must be text` })
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

module.exports = { trimmed, objectId };
