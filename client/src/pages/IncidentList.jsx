import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { PlusCircle, RotateCcw, Search, SearchX, ShieldCheck } from 'lucide-react';
import { incidentService, userService } from '../services';
import useFetch from '../hooks/useFetch';
import useDebounce from '../hooks/useDebounce';
import { EmptyState, ErrorState, PageHeader, Spinner } from '../components/Feedback';
import IncidentTable from '../components/IncidentTable';
import Pagination from '../components/Pagination';
import { ENVIRONMENTS, SEVERITIES, SORT_OPTIONS, STATUSES } from '../utils/constants';

const FILTER_KEYS = ['q', 'severity', 'status', 'environment', 'assignee', 'sort'];

/** Shared by "All incidents" and "My incidents" (mine = true locks the assignee filter to the current user). */
export default function IncidentList({ mine = false }) {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') || '';
  const [search, setSearch] = useState(urlQ);
  const debounced = useDebounce(search);
  const lastUrlQ = useRef(urlQ);
  const waitingForUrlSearch = useRef(false);

  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = {
    ...Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || undefined])),
    sort: params.get('sort') || 'newest',
    page,
    limit: 10,
    ...(mine ? { assignee: 'me' } : {}),
  };

  // Always build the next URL from the latest params (not a possibly stale render closure),
  // so quick consecutive filter changes don't overwrite each other.
  const latest = useRef(params);
  useEffect(() => {
    latest.current = params;
  }, [params]);
  const update = (changes) => {
    const next = new URLSearchParams(latest.current);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page'); // any filter change returns to page 1
    latest.current = next;
    setParams(next, { replace: true });
  };

  // Keep the draft synchronized when browser navigation changes the URL.
  useEffect(() => {
    if (lastUrlQ.current === urlQ) return;
    lastUrlQ.current = urlQ;
    waitingForUrlSearch.current = true;
    if (search !== urlQ) setSearch(urlQ);
  }, [urlQ, search]);

  // Push the debounced search text into the URL, except while applying browser navigation.
  useEffect(() => {
    if (waitingForUrlSearch.current) {
      if (search === urlQ && debounced === urlQ) waitingForUrlSearch.current = false;
      return;
    }
    if (debounced !== urlQ) update({ q: debounced.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced, urlQ]);

  const engineers = useFetch(() => (mine ? Promise.resolve({ data: [] }) : userService.engineers()), [mine]);
  const { data, loading, error, reload } = useFetch(() => incidentService.list(query), [params.toString(), mine]);

  const filtersActive =
    FILTER_KEYS.filter((k) => k !== 'sort').some((k) => params.get(k)) &&
    !(mine && !params.get('q') && !params.get('severity') && !params.get('status') && !params.get('environment'));
  const reset = () => {
    setSearch('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const select = (name, label, options, extra) => (
    <div>
      <label htmlFor={`f-${name}`} className="label">
        {label}
      </label>
      <select
        id={`f-${name}`}
        className="input"
        value={params.get(name) || ''}
        onChange={(e) => update({ [name]: e.target.value })}
      >
        {extra}
        {options}
      </select>
    </div>
  );

  const items = data?.data || [];
  const meta = data?.meta;

  return (
    <>
      <PageHeader
        title={mine ? 'My incidents' : 'All incidents'}
        subtitle={
          mine ? 'Incidents currently assigned to you.' : 'Search, filter and prioritise every reported incident.'
        }
        actions={
          <Link to="/incidents/new" className="btn-primary">
            <PlusCircle className="h-4 w-4" aria-hidden="true" /> Report incident
          </Link>
        }
      />

      <section className="card mb-4 p-4" aria-label="Filters">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2">
            <label htmlFor="f-search" className="label">
              Search
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="f-search"
                type="search"
                className="input pl-9"
                placeholder="Title or ID (e.g. INC-0007)"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          {select(
            'severity',
            'Severity',
            SEVERITIES.map((s) => <option key={s}>{s}</option>),
            <option value="">All severities</option>
          )}
          {select(
            'status',
            'Status',
            STATUSES.map((s) => <option key={s}>{s}</option>),
            <option value="">All statuses</option>
          )}
          {select(
            'environment',
            'Environment',
            ENVIRONMENTS.map((s) => <option key={s}>{s}</option>),
            <option value="">All environments</option>
          )}
          {!mine &&
            select(
              'assignee',
              'Assignee',
              (engineers.data?.data || []).map((u) => (
                <option key={u._id} value={u._id}>
                  {u.name}
                </option>
              )),
              [
                <option key="all" value="">
                  Anyone
                </option>,
                <option key="me" value="me">
                  Assigned to me
                </option>,
                <option key="un" value="unassigned">
                  Unassigned
                </option>,
              ]
            )}
          {!mine && engineers.loading && <p role="status" className="text-xs text-slate-500">Loading assignees…</p>}
          {!mine && engineers.error && (
            <p role="alert" className="text-xs text-red-700">
              Could not load assignees.{' '}
              <button type="button" className="font-medium underline" onClick={engineers.reload}>
                Try again
              </button>
            </p>
          )}
          <div className="lg:col-start-5">
            <label htmlFor="f-sort" className="label">
              Sort by
            </label>
            <select
              id="f-sort"
              className="input"
              value={query.sort}
              onChange={(e) => update({ sort: e.target.value === 'newest' ? '' : e.target.value })}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button className="btn-secondary w-full" onClick={reset} disabled={!filtersActive && !params.get('sort')}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset filters
            </button>
          </div>
        </div>
        {query.sort === 'priority' && (
          <p className="mt-3 text-xs text-slate-500">
            Priority = severity (Critical &gt; High &gt; Medium &gt; Low); within the same severity, Production
            incidents rank higher.
          </p>
        )}
      </section>

      <section className="card overflow-hidden" aria-busy={loading}>
        {loading && !data ? (
          <Spinner label="Loading incidents…" />
        ) : error && !data ? (
          <div className="p-6">
            <ErrorState message={error} onRetry={reload} />
          </div>
        ) : items.length === 0 ? (
          filtersActive ? (
            <EmptyState
              icon={SearchX}
              title="No incidents match your filters"
              description="Try a different search term or clear the filters."
              action={
                <button className="btn-secondary" onClick={reset}>
                  Reset filters
                </button>
              }
            />
          ) : mine ? (
            <EmptyState
              icon={ShieldCheck}
              title="Nothing assigned to you"
              description="Incidents assigned to you will appear here."
              action={
                <Link to="/incidents" className="btn-secondary">
                  Browse all incidents
                </Link>
              }
            />
          ) : (
            <EmptyState
              title="No incidents reported yet"
              description="Report an incident to start tracking it."
              action={
                <Link to="/incidents/new" className="btn-primary">
                  Report incident
                </Link>
              }
            />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            {error && (
              <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
                {error}
              </p>
            )}
            <IncidentTable incidents={items} />
            <Pagination meta={meta} onPage={(p) => update({ page: String(p) })} />
          </div>
        )}
      </section>
    </>
  );
}
