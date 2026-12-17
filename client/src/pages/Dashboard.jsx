import { Link } from 'react-router-dom';
import { AlertOctagon, CheckCircle2, CircleDot, Clock, Layers, Loader, ShieldAlert } from 'lucide-react';
import { dashboardService } from '../services';
import useFetch from '../hooks/useFetch';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/Feedback';
import { EnvironmentChart, SeverityChart, StatusChart, TrendChart } from '../components/Charts';
import IncidentTable from '../components/IncidentTable';
import { formatHours } from '../utils/format';

function StatCard({ label, value, Icon, tone, hint }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={`rounded-lg p-2 ${tone}`}>
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900" data-testid={`stat-${label}`}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const Panel = ({ title, children, action, className = '' }) => (
  <section className={`card p-5 ${className}`}>
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

export default function Dashboard() {
  const { data, loading, error, reload } = useFetch(() => dashboardService.stats(), []);

  if (loading && !data) return <Spinner label="Loading dashboard…" />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  const s = data.data;
  const t = s.totals;
  const avg = s.averageResolution;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live overview of incident activity across all environments." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <StatCard label="Total incidents" value={t.total} Icon={Layers} tone="bg-slate-100 text-slate-600" />
        <StatCard label="Open" value={t.open} Icon={CircleDot} tone="bg-blue-50 text-blue-600" />
        <StatCard label="In progress" value={t.inProgress} Icon={Loader} tone="bg-violet-50 text-violet-600" />
        <StatCard label="Resolved" value={t.resolved} Icon={CheckCircle2} tone="bg-emerald-50 text-emerald-600" />
        <StatCard
          label="Critical"
          value={t.critical}
          Icon={AlertOctagon}
          tone="bg-red-50 text-red-600"
          hint={`${t.openCritical} still unresolved`}
        />
        <StatCard
          label="Avg. resolution"
          value={formatHours(avg.hours)}
          Icon={Clock}
          tone="bg-amber-50 text-amber-600"
          hint={avg.resolvedCount ? `Across ${avg.resolvedCount} resolved` : 'No resolved incidents yet'}
        />
      </div>

      {t.total === 0 ? (
        <div className="card mt-6">
          <EmptyState
            icon={ShieldAlert}
            title="No incidents yet"
            description="Charts and analytics appear here once incidents are reported."
            action={
              <Link to="/incidents/new" className="btn-primary">
                Report the first incident
              </Link>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <Panel title="Severity distribution">
              <SeverityChart data={s.bySeverity} />
            </Panel>
            <Panel title="Status distribution">
              <StatusChart data={s.byStatus} />
            </Panel>
            <Panel title="Incidents by environment">
              <EnvironmentChart data={s.byEnvironment} />
            </Panel>
          </div>
          <Panel title="Incident activity — last 14 days" className="mt-4">
            <TrendChart data={s.trend} />
          </Panel>
          <div className="mt-4 grid gap-4 xl:grid-cols-2">
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between p-5 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Recent incidents</h2>
                <Link to="/incidents" className="text-sm font-medium text-blue-600 hover:underline">
                  View all
                </Link>
              </div>
              <IncidentTable incidents={s.recent} compact />
            </section>
            <section className="card overflow-hidden">
              <div className="p-5 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Recently resolved</h2>
              </div>
              {s.recentlyResolved.length ? (
                <IncidentTable incidents={s.recentlyResolved} compact />
              ) : (
                <EmptyState title="Nothing resolved yet" description="Resolved incidents will be listed here." />
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
