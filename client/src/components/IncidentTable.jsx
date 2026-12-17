import { Link } from 'react-router-dom';
import { EnvBadge, SeverityBadge, StatusBadge } from './Badges';
import { formatDateTime, timeAgo } from '../utils/format';

const assigneeName = (i) => i.assignedTo?.name || 'Unassigned';

/** Table on desktop, stacked cards on small screens. */
export default function IncidentTable({ incidents, compact = false }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="th">Incident</th>
              <th className="th">Service</th>
              <th className="th">Severity</th>
              <th className="th">Status</th>
              {!compact && <th className="th">Environment</th>}
              <th className="th">Assignee</th>
              <th className="th">{compact ? 'Created' : 'Updated'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {incidents.map((i) => (
              <tr key={i._id} className="hover:bg-slate-50">
                <td className="td max-w-xs">
                  <Link to={`/incidents/${i._id}`} className="block font-medium text-slate-900 hover:text-blue-600">
                    <span className="block truncate">{i.title}</span>
                  </Link>
                  <span className="font-mono text-xs text-slate-500">{i.incidentId}</span>
                </td>
                <td className="td text-slate-600">{i.service}</td>
                <td className="td">
                  <SeverityBadge severity={i.severity} />
                </td>
                <td className="td">
                  <StatusBadge status={i.status} />
                </td>
                {!compact && (
                  <td className="td">
                    <EnvBadge environment={i.environment} />
                  </td>
                )}
                <td className={`td ${i.assignedTo ? 'text-slate-700' : 'italic text-slate-400'}`}>{assigneeName(i)}</td>
                <td
                  className="td whitespace-nowrap text-slate-500"
                  title={formatDateTime(compact ? i.createdAt : i.updatedAt)}
                >
                  {timeAgo(compact ? i.createdAt : i.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {incidents.map((i) => (
          <li key={i._id} className="p-4">
            <Link to={`/incidents/${i._id}`} className="font-medium text-slate-900 hover:text-blue-600">
              {i.title}
            </Link>
            <p className="mt-0.5 font-mono text-xs text-slate-500">
              {i.incidentId} · {i.service}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <SeverityBadge severity={i.severity} />
              <StatusBadge status={i.status} />
              <EnvBadge environment={i.environment} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {assigneeName(i)} · updated {timeAgo(i.updatedAt)}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
