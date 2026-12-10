import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Filter, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';
import { api } from '../api/client';
import { EnvironmentBadge, SeverityBadge, StatusBadge } from '../components/Badge';
import { IncidentFormModal } from '../components/IncidentFormModal';
import { useToast } from '../context/ToastContext';
import { formatRelativeTime } from '../utils/format';

export function IncidentsPage() {
  const { addToast } = useToast();
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [runbooks, setRunbooks] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [service, setService] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listIncidents({
        search: search.trim(),
        status,
        severity,
        service,
        sortBy,
        page,
        limit: 10,
      });
      setIncidents(res.items || []);
      setServices(res.services || []);
      setPagination(res.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Failed to load incidents');
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, service, sortBy, page]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchIncidents();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchIncidents]);

  useEffect(() => {
    api
      .listRunbooks()
      .then((res) => setRunbooks(res.items || []))
      .catch(() => {});
  }, []);

  const handleCreate = async (payload) => {
    setSubmitting(true);
    try {
      const { incident } = await api.createIncident(payload);
      addToast(`Declared ${incident.incidentKey}`);
      setIsModalOpen(false);
      setPage(1);
      await fetchIncidents();
    } finally {
      setSubmitting(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
    setSeverity('all');
    setService('all');
    setSortBy('createdAt');
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Incidents</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track, triage, and resolve cloud service incidents across environments.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center whitespace-nowrap shrink-0 gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Declare Incident
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
          <div className="sm:col-span-2 lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search incidents"
              placeholder="Search key, title, service, assignee..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="mitigated">Mitigated</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by severity"
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Severities</option>
              <option value="SEV-1">SEV-1</option>
              <option value="SEV-2">SEV-2</option>
              <option value="SEV-3">SEV-3</option>
              <option value="SEV-4">SEV-4</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Filter by service"
              value={service}
              onChange={(e) => {
                setService(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="all">All Services</option>
              {services.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <select
              aria-label="Sort incidents"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            >
              <option value="createdAt">Newest First</option>
              <option value="updatedAt">Recently Updated</option>
              <option value="severity">Severity</option>
            </select>
          </div>
        </div>

        {(search || status !== 'all' || severity !== 'all' || service !== 'all') && (
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
            <span className="inline-flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Showing {pagination.total} matching incident(s)
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-indigo-600 hover:text-indigo-700 font-medium"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Incidents List */}
      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading incidents...
        </div>
      ) : incidents.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center">
          <p className="text-sm font-medium text-slate-700">No incidents match your current filters.</p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing filters or declaring a new incident.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="divide-y divide-slate-100">
            {incidents.map((inc) => (
              <Link
                key={inc._id}
                to={`/incidents/${inc._id}`}
                className="block p-4 sm:px-5 hover:bg-slate-50 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-semibold text-indigo-600">
                      {inc.incidentKey}
                    </span>
                    <SeverityBadge severity={inc.severity} />
                    <EnvironmentBadge environment={inc.environment} />
                    <h3 className="text-sm font-semibold text-slate-900 truncate">{inc.title}</h3>
                  </div>
                  <StatusBadge status={inc.status} />
                </div>

                <p className="mt-1.5 text-xs text-slate-600 line-clamp-1">{inc.description}</p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                    {inc.service}
                  </span>
                  <span>Assignee: {inc.assigneeName || 'Unassigned'}</span>
                  <span>Opened {formatRelativeTime(inc.detectedAt)}</span>
                  {inc.runbook && (
                    <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                      <BookOpen className="w-3.5 h-3.5" />
                      {inc.runbook.title}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                <button
                  type="button"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <IncidentFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreate}
        runbooks={runbooks}
        submitting={submitting}
      />
    </div>
  );
}
