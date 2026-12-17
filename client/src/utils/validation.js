import { ENVIRONMENTS, SEVERITIES } from './constants';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email) {
  if (!email.trim()) return 'Email is required';
  if (!EMAIL.test(email.trim())) return 'Enter a valid email address';
  return '';
}

export function validatePassword(password) {
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (!/[a-z]/.test(password)) return 'Password must contain a lowercase letter';
  if (!/[A-Z]/.test(password)) return 'Password must contain an uppercase letter';
  if (!/[0-9]/.test(password)) return 'Password must contain a number';
  return '';
}

export function validateLogin({ email, password }) {
  const errors = {};
  const e = validateEmail(email);
  if (e) errors.email = e;
  if (!password) errors.password = 'Password is required';
  return errors;
}

export function validateRegister({ name, email, password, confirm }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  const e = validateEmail(email);
  if (e) errors.email = e;
  const p = validatePassword(password);
  if (p) errors.password = p;
  if (confirm !== password) errors.confirm = 'Passwords do not match';
  return errors;
}

export function validateIncident(v) {
  const errors = {};
  if (v.title.trim().length < 5) errors.title = 'Title must be at least 5 characters';
  else if (v.title.trim().length > 140) errors.title = 'Title must be at most 140 characters';
  if (v.description.trim().length < 10) errors.description = 'Description must be at least 10 characters';
  else if (v.description.trim().length > 5000) errors.description = 'Description must be at most 5000 characters';
  if (v.service.trim().length < 2) errors.service = 'Affected service is required';
  if (!ENVIRONMENTS.includes(v.environment)) errors.environment = 'Select an environment';
  if (!SEVERITIES.includes(v.severity)) errors.severity = 'Select a severity';
  return errors;
}

export const validateResolutionNotes = (notes) =>
  notes.trim().length < 10 ? 'Resolution notes must be at least 10 characters' : '';
