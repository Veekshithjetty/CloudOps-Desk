import {
  validateIncident,
  validateLogin,
  validatePassword,
  validateRegister,
  validateResolutionNotes,
} from './validation';
import { formatDuration, formatHours, timeAgo } from './format';
import { getErrorMessage, getFieldErrors, getMutationErrorMessage } from './errors';

describe('validation', () => {
  test('password rules', () => {
    expect(validatePassword('')).toMatch(/required/);
    expect(validatePassword('Ab1')).toMatch(/8 characters/);
    expect(validatePassword('alllowercase1')).toMatch(/upper/);
    expect(validatePassword('NoNumbersHere')).toMatch(/number/);
    expect(validatePassword('Passw0rdOK')).toBe('');
  });
  test('login requires a valid email and a password', () => {
    expect(validateLogin({ email: 'bad', password: '' })).toEqual({
      email: 'Enter a valid email address',
      password: 'Password is required',
    });
    expect(validateLogin({ email: 'a@b.co', password: 'x' })).toEqual({});
  });
  test('register checks confirmation', () => {
    const e = validateRegister({ name: 'A', email: 'a@b.co', password: 'Passw0rdOK', confirm: 'nope' });
    expect(Object.keys(e).sort()).toEqual(['confirm', 'name']);
  });
  test('incident rules', () => {
    const ok = {
      title: 'Valid title',
      description: 'A long enough description',
      service: 'api',
      environment: 'Staging',
      severity: 'High',
    };
    expect(validateIncident(ok)).toEqual({});
    expect(
      Object.keys(
        validateIncident({ ...ok, title: 'abc', description: 'x', service: '', environment: '', severity: '' })
      ).sort()
    ).toEqual(['description', 'environment', 'service', 'severity', 'title']);
  });
  test('resolution notes need 10 characters', () => {
    expect(validateResolutionNotes('short')).toBeTruthy();
    expect(validateResolutionNotes('Rolled back the deploy')).toBe('');
  });
});

describe('format', () => {
  test('formatHours', () => {
    expect(formatHours(null)).toBe('—');
    expect(formatHours(0.5)).toBe('30 min');
    expect(formatHours(9.9)).toBe('9.9 h');
    expect(formatHours(90)).toBe('3d 18h');
  });
  test('formatDuration', () => {
    expect(formatDuration('2026-01-01T00:00:00Z', '2026-01-01T03:00:00Z')).toBe('3 h');
    expect(formatDuration(null, null)).toBe('—');
  });
  test('timeAgo', () => {
    const now = Date.parse('2026-01-02T00:00:00Z');
    expect(timeAgo('2026-01-01T23:59:50Z', now)).toBe('just now');
    expect(timeAgo('2026-01-01T22:00:00Z', now)).toBe('2 hours ago');
    expect(timeAgo('2025-12-31T00:00:00Z', now)).toBe('2 days ago');
  });
});

describe('errors', () => {
  test('uses the server message when present', () => {
    expect(getErrorMessage({ response: { data: { error: { message: 'Nope' } } } })).toBe('Nope');
  });
  test('detects network failures', () => {
    expect(getErrorMessage({ request: {} })).toMatch(/Cannot reach the server/);
  });
  test('mutation timeouts advise checking the outcome before resubmitting', () => {
    expect(getMutationErrorMessage({ code: 'ECONNABORTED' })).toMatch(
      /may have completed.*check the latest state before resubmitting/
    );
    expect(getMutationErrorMessage({ code: 'ETIMEDOUT' })).toMatch(/before resubmitting/);
    expect(getMutationErrorMessage({ response: { data: { error: { message: 'Conflict' } } } })).toBe('Conflict');
  });
  test('maps field errors', () => {
    expect(
      getFieldErrors({ response: { data: { error: { details: [{ field: 'title', message: 'bad' }] } } } })
    ).toEqual({ title: 'bad' });
    expect(getFieldErrors({})).toEqual({});
  });
});
