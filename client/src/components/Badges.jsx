import { AlertOctagon, AlertTriangle, ArrowDown, CircleDot, Loader, CheckCircle2, Minus } from 'lucide-react';

const SEVERITY = {
  Critical: { cls: 'bg-red-50 text-red-700 ring-red-600/20', Icon: AlertOctagon },
  High: { cls: 'bg-orange-50 text-orange-700 ring-orange-600/20', Icon: AlertTriangle },
  Medium: { cls: 'bg-amber-50 text-amber-800 ring-amber-600/20', Icon: Minus },
  Low: { cls: 'bg-slate-100 text-slate-700 ring-slate-500/20', Icon: ArrowDown },
};
const STATUS = {
  Open: { cls: 'bg-blue-50 text-blue-700 ring-blue-600/20', Icon: CircleDot },
  'In Progress': { cls: 'bg-violet-50 text-violet-700 ring-violet-600/20', Icon: Loader },
  Resolved: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', Icon: CheckCircle2 },
};
const ENV = {
  Production: 'bg-blue-900 text-white ring-blue-900',
  Staging: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  Development: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

const base =
  'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset';

export function SeverityBadge({ severity }) {
  const { cls, Icon } = SEVERITY[severity] || SEVERITY.Low;
  return (
    <span className={`${base} ${cls}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const { cls, Icon } = STATUS[status] || STATUS.Open;
  return (
    <span className={`${base} ${cls}`}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {status}
    </span>
  );
}

export function EnvBadge({ environment }) {
  return <span className={`${base} ${ENV[environment] || ENV.Development}`}>{environment}</span>;
}
