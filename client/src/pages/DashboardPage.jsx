import { useEffect, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import * as appsApi from '../api/applications';
import { parseApiError } from '../api/client';
import { STATUSES, STATUS_LABELS } from '../utils/constants';
import { useDebounced } from '../hooks';
import Alert from '../components/Alert';
import StatsPanel from '../components/StatsPanel';
import ApplicationTable from '../components/ApplicationTable';

const PAGE_SIZE = 10;

export default function DashboardPage() {
  const [filters, setFilters] = useState({ status: '', search: '', sort: 'updated' });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [refreshCount, refresh] = useReducer((count) => count + 1, 0);
  const search = useDebounced(filters.search);

  useEffect(() => {
    let ignore = false;
    async function load() {
      try {
        const params = { sort: filters.sort, page, limit: PAGE_SIZE };
        if (filters.status) params.status = filters.status;
        if (search.trim()) params.search = search.trim();
        const [list, summary] = await Promise.all([appsApi.listApplications(params), appsApi.getStats()]);
        if (ignore) return;
        // A deletion or status change can remove the last row on a filtered page.
        if (page > list.pages) {
          setPage(list.pages);
          return;
        }
        setData(list);
        setStats(summary);
        setError('');
      } catch (err) {
        if (!ignore) setError(parseApiError(err).message);
      } finally {
        if (!ignore) setLoading(false);
      }
    }
    load();
    return () => { ignore = true; };
  }, [filters.status, filters.sort, search, page, refreshCount]);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  async function handleStatusChange(app, status) {
    setBusyId(app.id);
    try {
      await appsApi.updateApplication(app.id, { status });
      refresh();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete your application to ${app.company}?`)) return;
    setBusyId(app.id);
    try {
      await appsApi.deleteApplication(app.id);
      refresh();
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }

  const hasFilters = filters.status || search.trim();

  return (
    <>
      <StatsPanel stats={stats} />

      <section className="toolbar">
        <input
          type="search"
          placeholder="Search company, role or location…"
          aria-label="Search applications"
          value={filters.search}
          onChange={setFilter('search')}
        />
        <select aria-label="Filter by status" value={filters.status} onChange={setFilter('status')}>
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select aria-label="Sort by" value={filters.sort} onChange={setFilter('sort')}>
          <option value="updated">Recently updated</option>
          <option value="applied">Applied date</option>
          <option value="company">Company A–Z</option>
        </select>
      </section>

      <Alert onRetry={refresh}>{error}</Alert>

      {loading && !data && <p className="muted center">Loading applications…</p>}

      {data && data.items.length === 0 && (
        <div className="empty card">
          {hasFilters ? (
            <p>No applications match these filters.</p>
          ) : (
            <>
              <h2>No applications yet</h2>
              <p className="muted">Add the first job you're interested in to start tracking it.</p>
              <Link to="/applications/new" className="btn btn-primary">+ Add application</Link>
            </>
          )}
        </div>
      )}

      {data && data.items.length > 0 && (
        <>
          <ApplicationTable items={data.items} busyId={busyId} onStatusChange={handleStatusChange} onDelete={handleDelete} />
          {data.pages > 1 && (
            <div className="pagination">
              <button type="button" className="btn btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span className="muted">Page {data.page} of {data.pages} · {data.total} total</span>
              <button type="button" className="btn btn-small" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </>
      )}
    </>
  );
}
