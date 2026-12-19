import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import FormField from '../components/FormField';
import { FormAlert } from '../components/Feedback';
import { useAuth } from '../context/AuthContext';
import { validateLogin } from '../utils/validation';
import { getMutationErrorMessage } from '../utils/errors';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setValues((v) => ({ ...v, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const found = validateLogin(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await login({ email: values.email.trim(), password: values.password });
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      setFormError(getMutationErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Sign in to manage incidents."
      footer={
        <>
          New to CloudOps Desk?{' '}
          <Link to="/register" className="font-medium text-blue-600 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4" aria-label="Sign in form">
        <FormAlert message={formError} />
        <FormField label="Email" required error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" value={values.email} onChange={set('email')} />}
        </FormField>
        <FormField label="Password" required error={errors.password}>
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="current-password"
              value={values.password}
              onChange={set('password')}
            />
          )}
        </FormField>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Sign in
        </button>
      </form>
      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-600">
        <p className="font-medium text-slate-800">Demo accounts (local demo data only)</p>
        <p className="mt-1">
          Admin: <code>admin@cloudops.demo</code>
        </p>
        <p>
          Engineer: <code>ravi@cloudops.demo</code>
        </p>
        <p>
          Password: <code>Demo@12345</code>
        </p>
      </div>
    </AuthLayout>
  );
}
