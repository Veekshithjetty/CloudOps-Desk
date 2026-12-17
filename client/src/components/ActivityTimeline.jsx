import { ArrowRightLeft, CheckCircle2, Flag, Pencil, PlusCircle, UserCheck } from 'lucide-react';
import { formatDateTime } from '../utils/format';

const TYPES = {
  created: { label: 'Incident created', Icon: PlusCircle, color: 'bg-blue-100 text-blue-600' },
  updated: { label: 'Incident updated', Icon: Pencil, color: 'bg-slate-100 text-slate-600' },
  severity_changed: { label: 'Severity changed', Icon: Flag, color: 'bg-orange-100 text-orange-600' },
  status_changed: { label: 'Status changed', Icon: ArrowRightLeft, color: 'bg-violet-100 text-violet-600' },
  assigned: { label: 'Engineer assigned', Icon: UserCheck, color: 'bg-sky-100 text-sky-600' },
  reassigned: { label: 'Incident reassigned', Icon: UserCheck, color: 'bg-sky-100 text-sky-600' },
  resolved: { label: 'Incident resolved', Icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-600' },
};

const FIELD_LABELS = {
  title: 'Title',
  description: 'Description',
  service: 'Service',
  environment: 'Environment',
  resolutionNotes: 'Resolution notes',
};
const short = (v) => (typeof v === 'string' && v.length > 60 ? `${v.slice(0, 57)}…` : v || '—');

function Details({ activity }) {
  const d = activity.details || {};
  switch (activity.type) {
    case 'created':
      return (
        <p>
          Reported as <b>{d.severity}</b> in <b>{d.environment}</b>
          {d.service ? (
            <>
              {' '}
              for <b>{d.service}</b>
            </>
          ) : null}
          .
        </p>
      );
    case 'severity_changed':
      return (
        <p>
          <b>{d.from}</b> → <b>{d.to}</b>
        </p>
      );
    case 'status_changed':
      return (
        <p>
          <b>{d.from}</b> → <b>{d.to}</b>
        </p>
      );
    case 'assigned':
    case 'reassigned':
      return (
        <p>
          {d.from ? (
            <>
              <b>{d.from.name}</b> →{' '}
            </>
          ) : (
            'Assigned to '
          )}
          <b>{d.to?.name}</b>
        </p>
      );
    case 'resolved':
      return (
        <>
          <p>
            <b>{d.from}</b> → <b>{d.to}</b>
          </p>
          {d.resolutionNotes && <p className="mt-1 rounded-md bg-slate-50 p-2 text-slate-600">{d.resolutionNotes}</p>}
        </>
      );
    case 'updated':
      return (
        <ul className="space-y-0.5">
          {Object.entries(d.changes || {}).map(([field, c]) => (
            <li key={field}>
              {FIELD_LABELS[field] || field}: <span className="text-slate-500 line-through">{short(c.from)}</span> →{' '}
              <b>{short(c.to)}</b>
            </li>
          ))}
        </ul>
      );
    default:
      return null;
  }
}

export default function ActivityTimeline({ activities }) {
  return (
    <ol className="relative space-y-6" aria-label="Activity timeline">
      <span className="absolute left-4 top-2 h-[calc(100%-1rem)] w-px bg-slate-200" aria-hidden="true" />
      {activities.map((a) => {
        const meta = TYPES[a.type] || TYPES.updated;
        return (
          <li key={a._id} className="relative flex gap-4">
            <span
              className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${meta.color}`}
            >
              <meta.Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5 text-sm text-slate-700">
              <p className="font-medium text-slate-900">{meta.label}</p>
              <Details activity={a} />
              <p className="mt-1 text-xs text-slate-500">
                {a.user?.name || 'Deleted user'} · <time dateTime={a.createdAt}>{formatDateTime(a.createdAt)}</time>
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
