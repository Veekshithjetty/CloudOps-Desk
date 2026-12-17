const { z } = require('zod');
const { trimmed } = require('./common');

const password = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters') // bcrypt truncates beyond 72 bytes
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

// Unknown keys (e.g. "role") are stripped by zod's default object behaviour,
// which is what prevents privilege escalation through public registration.
const register = z.object({
  name: trimmed(2, 80, 'Name'),
  email: z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Invalid email address').max(254),
  password,
});

const login = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Invalid email address'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required').max(200),
});

const updateProfile = z.object({ name: trimmed(2, 80, 'Name') });

const changePassword = z.object({
  currentPassword: z.string({ required_error: 'Current password is required' }).min(1, 'Current password is required'),
  newPassword: password,
});

module.exports = { register, login, updateProfile, changePassword };
