import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import FormField from '../components/FormField';
import { FormAlert } from '../components/Feedback';
import { useAuth } from '../context/AuthContext';
import { validateRegister } from '../utils/validation';
import { getFieldErrors, getMutationErrorMessage } from '../utils/errors';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setValues((v) => ({ ...v, [f]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const found = validateRegister(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await register({ name: values.name.trim(), email: values.email.trim(), password: values.password });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getMutationErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Join your team as an engineer."
      footer={
        <>
          Already registered?{' '}
          <Link to="/login" className="font-medium text-blue-600 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} noValidate className="space-y-4" aria-label="Registration form">
        <FormAlert message={formError} />
        <FormField label="Full name" required error={errors.name}>
          {(p) => <input {...p} type="text" autoComplete="name" value={values.name} onChange={set('name')} />}
        </FormField>
        <FormField label="Email" required error={errors.email}>
          {(p) => <input {...p} type="email" autoComplete="email" value={values.email} onChange={set('email')} />}
        </FormField>
        <FormField
          label="Password"
          required
          error={errors.password}
          hint="At least 8 characters with upper-case, lower-case and a number."
        >
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              value={values.password}
              onChange={set('password')}
            />
          )}
        </FormField>
        <FormField label="Confirm password" required error={errors.confirm}>
          {(p) => (
            <input
              {...p}
              type="password"
              autoComplete="new-password"
              value={values.confirm}
              onChange={set('confirm')}
            />
          )}
        </FormField>
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Create account
        </button>
      </form>
    </AuthLayout>
  );
}
