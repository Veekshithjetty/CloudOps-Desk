import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authService } from '../services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import FormField from '../components/FormField';
import { FormAlert, PageHeader } from '../components/Feedback';
import { validatePassword } from '../utils/validation';
import { getMutationErrorMessage } from '../utils/errors';
import { formatDate } from '../utils/format';

export default function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(user.name);
  const [nameError, setNameError] = useState('');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwFormError, setPwFormError] = useState('');
  const [busy, setBusy] = useState('');

  async function saveName(e) {
    e.preventDefault();
    if (name.trim().length < 2) return setNameError('Name must be at least 2 characters');
    setNameError('');
    setBusy('name');
    try {
      const res = await authService.updateProfile({ name: name.trim() });
      setUser(res.data.user);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getMutationErrorMessage(err));
    } finally {
      setBusy('');
    }
    return undefined;
  }

  async function savePassword(e) {
    e.preventDefault();
    const errs = {};
    if (!pw.currentPassword) errs.currentPassword = 'Current password is required';
    const p = validatePassword(pw.newPassword);
    if (p) errs.newPassword = p;
    setPwErrors(errs);
    setPwFormError('');
    if (Object.keys(errs).length) return;
    setBusy('pw');
    try {
      await authService.changePassword(pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast.success('Password changed');
    } catch (err) {
      setPwFormError(getMutationErrorMessage(err));
    } finally {
      setBusy('');
    }
  }

  return (
    <>
      <PageHeader title="Account settings" subtitle="Manage your profile and password." />
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Profile</h2>
          <dl className="mb-5 space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Email</dt>
              <dd className="mt-0.5 text-slate-900">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Role</dt>
              <dd className="mt-0.5 capitalize text-slate-900">{user.role}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-500">Member since</dt>
              <dd className="mt-0.5 text-slate-900">{formatDate(user.createdAt)}</dd>
            </div>
          </dl>
          <form onSubmit={saveName} noValidate className="space-y-4" aria-label="Profile form">
            <FormField label="Full name" error={nameError}>
              {(p) => <input {...p} type="text" value={name} onChange={(e) => setName(e.target.value)} />}
            </FormField>
            <button className="btn-primary" disabled={busy === 'name'}>
              {busy === 'name' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Save profile
            </button>
          </form>
        </section>

        <section className="card p-6">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Change password</h2>
          <form onSubmit={savePassword} noValidate className="space-y-4" aria-label="Password form">
            <FormAlert message={pwFormError} />
            <FormField label="Current password" error={pwErrors.currentPassword}>
              {(p) => (
                <input
                  {...p}
                  type="password"
                  autoComplete="current-password"
                  value={pw.currentPassword}
                  onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
                />
              )}
            </FormField>
            <FormField
              label="New password"
              error={pwErrors.newPassword}
              hint="At least 8 characters with upper-case, lower-case and a number."
            >
              {(p) => (
                <input
                  {...p}
                  type="password"
                  autoComplete="new-password"
                  value={pw.newPassword}
                  onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
                />
              )}
            </FormField>
            <button className="btn-primary" disabled={busy === 'pw'}>
              {busy === 'pw' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Update password
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
