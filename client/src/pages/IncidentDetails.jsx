import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, RotateCcw, Trash2, UserCheck } from 'lucide-react';
import { incidentService, userService } from '../services';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ErrorState, Spinner } from '../components/Feedback';
import { EnvBadge, SeverityBadge, StatusBadge } from '../components/Badges';
import ActivityTimeline from '../components/ActivityTimeline';
import ConfirmDialog from '../components/ConfirmDialog';
import { STATUS_TRANSITIONS } from '../utils/constants';
import { formatDateTime, formatDuration } from '../utils/format';
import { getMutationErrorMessage, isConcurrentModification } from '../utils/errors';
import { validateResolutionNotes } from '../utils/validation';

const Field = ({ label, children }) => (
  <div>
    <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
    <dd className="mt-1 text-sm text-slate-900">{children}</dd>
  </div>
);

export default function IncidentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const incidentQ = useFetch(() => incidentService.get(id), [id]);
  const activityQ = useFetch(() => incidentService.activity(id), [id]);
  const engineersQ = useFetch(() => userService.engineers(), []);

  const [assignee, setAssignee] = useState('');
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null); // 'delete' | 'resolve'
  const [notes, setNotes] = useState('');
  const [notesError, setNotesError] = useState('');
  const [conflictNeedsReview, setConflictNeedsReview] = useState(false);

  useEffect(() => {
    setAssignee('');
    setDialog(null);
    setNotes('');
    setNotesError('');
    setConflictNeedsReview(false);
  }, [id]);

  if (incidentQ.loading && !incidentQ.data) return <Spinner label="Loading incident…" />;
  if (incidentQ.error || !incidentQ.data) {
    return (
      <div className="space-y-4">
        <Link to="/incidents" className="btn-ghost -ml-3">
          <ArrowLeft className="h-4 w-4" /> Back to incidents
        </Link>
        <ErrorState message={incidentQ.error || 'Incident not found'} onRetry={incidentQ.reload} />
      </div>
    );
  }

  const incident = incidentQ.data.data;
  const engineers = engineersQ.data?.data || [];
  const me = user._id;
  const isReporter = incident.reporter?._id === me;
  const isAssignee = incident.assignedTo?._id === me;
  const canModify = isAdmin || isReporter || isAssignee;
  const canAssign = isAdmin || isAssignee || !incident.assignedTo;
  const assignable = isAdmin ? engineers : engineers.filter((u) => u._id === me || isAssignee);
  const transitions = STATUS_TRANSITIONS[incident.status];

  const refresh = () => Promise.all([incidentQ.reload(), activityQ.reload()]);

  async function run(fn, successMessage) {
    setBusy(true);
    try {
      await fn();
      toast.success(successMessage);
      await refresh();
      return true;
    } catch (err) {
      if (isConcurrentModification(err)) {
        await refresh();
        setConflictNeedsReview(true);
        toast.error(
          'This incident changed elsewhere. The latest incident and activity were refreshed. Review them before manually retrying.'
        );
      } else {
        toast.error(getMutationErrorMessage(err));
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  const changeStatus = (status) =>
    status === 'Resolved'
      ? (setNotes(''), setNotesError(''), setDialog('resolve'))
      : run(() => incidentService.changeStatus(id, { status }), `Status changed to ${status}`);

  async function confirmResolve() {
    const err = validateResolutionNotes(notes);
    setNotesError(err);
    if (err) return;
    if (
      await run(
        () => incidentService.changeStatus(id, { status: 'Resolved', resolutionNotes: notes.trim() }),
        'Incident resolved'
      )
    )
      setDialog(null);
  }

  async function confirmDelete() {
    setBusy(true);
    try {
      await incidentService.remove(id);
      toast.success(`${incident.incidentId} deleted`);
      navigate('/incidents', { replace: true });
    } catch (err) {
      if (isConcurrentModification(err)) {
        await refresh();
        setConflictNeedsReview(true);
        toast.error(
          'This incident changed elsewhere. The latest incident and activity were refreshed. Review the updated incident before choosing whether to delete it.'
        );
      } else {
        toast.error(getMutationErrorMessage(err));
        setDialog(null);
      }
      setBusy(false);
    }
  }

  return (
    <>
      <Link to="/incidents" className="btn-ghost -ml-3 mb-2">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to incidents
      </Link>

      {conflictNeedsReview && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
        >
          <span>The incident changed elsewhere. Latest details and activity are loaded; review them before retrying.</span>
          {dialog !== 'delete' && dialog !== 'resolve' && (
            <button type="button" className="btn-secondary" onClick={() => setConflictNeedsReview(false)}>
              I reviewed the latest incident
            </button>
          )}
        </div>
      )}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-sm text-slate-500">{incident.incidentId}</p>
          <h1 className="mt-1 break-words text-2xl font-semibold tracking-tight text-slate-900">{incident.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2">
            <SeverityBadge severity={incident.severity} />
            <StatusBadge status={incident.status} />
            <EnvBadge environment={incident.environment} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canModify &&
            transitions.map((s) => (
              <button
                key={s}
                className={s === 'Resolved' ? 'btn-primary' : 'btn-secondary'}
                disabled={busy || conflictNeedsReview}
                onClick={() => changeStatus(s)}
              >
                {incident.status === 'Resolved' && <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                {incident.status === 'Resolved'
                  ? 'Reopen'
                  : s === 'Open'
                    ? 'Move back to Open'
                    : s === 'Resolved'
                      ? 'Resolve'
                      : 'Start work'}
              </button>
            ))}
          {canModify && (
            <Link to={`/incidents/${id}/edit`} className="btn-secondary">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </Link>
          )}
          {isAdmin && (
            <button className="btn-danger" onClick={() => setDialog('delete')} disabled={busy || conflictNeedsReview}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="card p-6">
            <h2 className="text-sm font-semibold text-slate-900">Description</h2>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
              {incident.description}
            </p>
          </section>

          {incident.status === 'Resolved' && (
            <section className="card border-emerald-200 bg-emerald-50/50 p-6">
              <h2 className="text-sm font-semibold text-emerald-900">Resolution</h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-emerald-900">
                {incident.resolutionNotes}
              </p>
              <p className="mt-3 text-xs text-emerald-800">
                Resolved {formatDateTime(incident.resolvedAt)} · took{' '}
                {formatDuration(incident.createdAt, incident.resolvedAt)}
              </p>
            </section>
          )}

          <section className="card p-6">
            <h2 className="mb-5 text-sm font-semibold text-slate-900">Activity timeline</h2>
            {activityQ.loading ? (
              <Spinner label="Loading activity…" className="py-6" />
            ) : activityQ.error || !activityQ.data ? (
              <ErrorState message={activityQ.error} onRetry={activityQ.reload} />
            ) : (
              <ActivityTimeline activities={activityQ.data?.data || []} />
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="mb-4 text-sm font-semibold text-slate-900">Details</h2>
            <dl className="space-y-4">
              <Field label="Affected service">{incident.service}</Field>
              <Field label="Reporter">{incident.reporter?.name || 'Deleted user'}</Field>
              <Field label="Assigned engineer">
                {incident.assignedTo ? (
                  incident.assignedTo.name
                ) : (
                  <span className="italic text-slate-400">Unassigned</span>
                )}
              </Field>
              <Field label="Created">{formatDateTime(incident.createdAt)}</Field>
              <Field label="Last updated">{formatDateTime(incident.updatedAt)}</Field>
              <Field label="Resolved">{formatDateTime(incident.resolvedAt)}</Field>
              <Field label="Priority score">
                {incident.priorityScore}{' '}
                <span className="text-xs text-slate-500">(severity ×100, +50 in Production)</span>
              </Field>
            </dl>
          </section>

          {canAssign && (
            <section className="card p-6">
              <h2 className="mb-3 text-sm font-semibold text-slate-900">
                {incident.assignedTo ? 'Reassign' : 'Assign'} incident
              </h2>
              <label htmlFor="assignee" className="label">
                Engineer
              </label>
              {engineersQ.loading ? (
                <Spinner label="Loading engineers…" className="py-3" />
              ) : engineersQ.error ? (
                <ErrorState message={engineersQ.error} onRetry={engineersQ.reload} />
              ) : (
                <>
                  <select
                    id="assignee"
                    className="input"
                    value={assignee}
                    onChange={(e) => setAssignee(e.target.value)}
                  >
                    <option value="">Select an engineer…</option>
                    {assignable
                      .filter((u) => u._id !== incident.assignedTo?._id)
                      .map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.name}
                        </option>
                      ))}
                  </select>
                  <button
                    className="btn-primary mt-3 w-full"
                    disabled={!assignee || busy || conflictNeedsReview}
                    onClick={async () => {
                      if (await run(() => incidentService.assign(id, assignee), 'Assignment updated')) setAssignee('');
                    }}
                  >
                    <UserCheck className="h-4 w-4" aria-hidden="true" />{' '}
                    {incident.assignedTo ? 'Reassign' : 'Assign'}
                  </button>
                </>
              )}
            </section>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={dialog === 'delete'}
        danger
        busy={busy}
        title={`Delete ${incident.incidentId}?`}
        description="This permanently deletes the incident and its activity history. This cannot be undone."
        confirmLabel="Delete incident"
        onConfirm={confirmDelete}
        onCancel={() => setDialog(null)}
        confirmDisabled={conflictNeedsReview}
      >
        {conflictNeedsReview && (
          <div className="mt-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p>
              Latest version: <strong>{incident.title}</strong> · {incident.status}
            </p>
            <button type="button" className="btn-secondary" onClick={() => setConflictNeedsReview(false)}>
              I reviewed the latest incident; allow one manual retry
            </button>
          </div>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={dialog === 'resolve'}
        busy={busy}
        title="Resolve incident"
        description="Describe what fixed the problem. Resolution notes are required."
        confirmLabel="Resolve incident"
        onConfirm={confirmResolve}
        onCancel={() => setDialog(null)}
        confirmDisabled={conflictNeedsReview}
      >
        {conflictNeedsReview && (
          <div className="mb-3 space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
            <p>
              Latest version: <strong>{incident.title}</strong> · {incident.status}
            </p>
            <button type="button" className="btn-secondary" onClick={() => setConflictNeedsReview(false)}>
              I reviewed the latest incident; allow one manual retry
            </button>
          </div>
        )}
        <label htmlFor="resolution-notes" className="label">
          Resolution notes
        </label>
        <textarea
          id="resolution-notes"
          rows={4}
          required
          aria-required="true"
          className={`input ${notesError ? 'input-error' : ''}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          aria-invalid={notesError ? 'true' : undefined}
          aria-describedby={notesError ? 'notes-err' : undefined}
        />
        {notesError && (
          <p id="notes-err" className="mt-1.5 text-sm text-red-600">
            {notesError}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}
