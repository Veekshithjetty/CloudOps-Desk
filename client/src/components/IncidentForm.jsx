import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import FormField from './FormField';
import { FormAlert } from './Feedback';
import { ENVIRONMENTS, SEVERITIES } from '../utils/constants';
import { validateIncident } from '../utils/validation';
import { getFieldErrors, getMutationErrorMessage, isConcurrentModification } from '../utils/errors';

const EMPTY = {
  title: '',
  description: '',
  service: '',
  environment: 'Production',
  severity: 'Medium',
  assignedTo: '',
};

/**
 * Shared create/edit form. `onSubmit(values)` must return a promise; rejections are
 * shown as a form alert and mapped to field errors when the server provides details.
 */
export default function IncidentForm({
  initial,
  engineers = [],
  engineersLoading = false,
  engineersError = '',
  onRetryEngineers,
  conflictIncident,
  showAssignee = false,
  submitLabel,
  onSubmit,
  onCancel,
  onConflict,
}) {
  const [values, setValues] = useState({ ...EMPTY, ...initial });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [conflictNeedsReview, setConflictNeedsReview] = useState(false);

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (conflictNeedsReview) return;
    const found = validateIncident(values);
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setErrors(getFieldErrors(err));
      if (isConcurrentModification(err)) {
        await onConflict?.();
        setConflictNeedsReview(true);
        setFormError(
          'This incident changed while you were editing. The latest version was refreshed; your draft is preserved. Review the conflict before retrying.'
        );
      } else {
        setFormError(getMutationErrorMessage(err));
      }
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5" aria-label="Incident form">
      <FormAlert message={formError} />
      {conflictNeedsReview && (
        <button type="button" className="btn-secondary" onClick={() => setConflictNeedsReview(false)}>
          I reviewed the conflict; allow one manual retry
        </button>
      )}
      {conflictNeedsReview && conflictIncident && (
        <section className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <h2 className="font-semibold">Latest server version</h2>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {['title', 'description', 'service', 'environment', 'severity'].map((field) => (
              <div key={field} className="min-w-0">
                <dt className="font-medium capitalize">{field}</dt>
                <dd className="break-words">{conflictIncident[field]}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <FormField label="Title" required error={errors.title}>
        {(p) => (
          <input
            {...p}
            type="text"
            value={values.title}
            onChange={set('title')}
            maxLength={140}
            placeholder="e.g. Checkout API returning 502 errors"
          />
        )}
      </FormField>
      <FormField
        label="Description"
        required
        error={errors.description}
        hint="What is happening, since when, and what is the impact?"
      >
        {(p) => <textarea {...p} rows={5} value={values.description} onChange={set('description')} maxLength={5000} />}
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Affected service" required error={errors.service}>
          {(p) => (
            <input
              {...p}
              type="text"
              value={values.service}
              onChange={set('service')}
              maxLength={80}
              placeholder="e.g. orders-db"
            />
          )}
        </FormField>
        <FormField label="Environment" required error={errors.environment}>
          {(p) => (
            <select {...p} value={values.environment} onChange={set('environment')}>
              {ENVIRONMENTS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Severity" required error={errors.severity}>
          {(p) => (
            <select {...p} value={values.severity} onChange={set('severity')}>
              {SEVERITIES.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          )}
        </FormField>
        {showAssignee && (
          <FormField label="Assign to" error={errors.assignedTo}>
            {(p) => (
              <select {...p} value={values.assignedTo} onChange={set('assignedTo')}>
                <option value="">Unassigned</option>
                {engineersLoading && <option disabled>Loading engineers…</option>}
                {engineers.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}
          </FormField>
        )}
        {showAssignee && engineersError && (
          <div role="alert" className="text-sm text-red-700 sm:col-span-2">
            Could not load engineers: {engineersError}{' '}
            <button type="button" className="font-medium underline" onClick={onRetryEngineers}>
              Try again
            </button>
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
        <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn-primary" disabled={busy || conflictNeedsReview}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
