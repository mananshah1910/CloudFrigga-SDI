import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckSquare,
  Clock,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client';
import { SeverityBadge, StatusBadge } from '../components/Badge';
import { IncidentFormModal } from '../components/IncidentFormModal';
import { useToast } from '../context/ToastContext';
import { formatDurationMinutes, formatRelativeTime } from '../utils/format';

export function DashboardPage() {
  const { addToast } = useToast();
  const [metrics, setMetrics] = useState(null);
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [metricsRes, runbooksRes] = await Promise.all([
        api.getMetrics(),
        api.listRunbooks(),
      ]);
      setMetrics(metricsRes);
      setRunbooks(runbooksRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateIncident = async (payload) => {
    setSubmitting(true);
    try {
      const { incident } = await api.createIncident(payload);
      addToast(`Declared ${incident.incidentKey}`);
      setIsModalOpen(false);
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 bg-slate-200 rounded w-56" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-center justify-between">
        <span>{error}</span>
        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 rounded-lg bg-red-100 hover:bg-red-200 text-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  const { summary, bySeverity, topServices, activeIncidents, recentActivity } = metrics;
  const maxServiceCount = Math.max(1, ...topServices.map((s) => s.count));

  const statCards = [
    {
      label: 'Active Incidents',
      value: summary.activeCount,
      sub: `${summary.totalIncidents} total logged`,
      icon: AlertTriangle,
      accent: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Critical SEV-1 Active',
      value: summary.activeSev1Count,
      sub: summary.activeSev1Count > 0 ? 'Immediate response needed' : 'All critical systems stable',
      icon: AlertOctagon,
      accent:
        summary.activeSev1Count > 0 ? 'text-red-600 bg-red-50' : 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Average MTTR',
      value: formatDurationMinutes(summary.avgMttrMinutes),
      sub: `${summary.resolvedCount} resolved incidents`,
      icon: Clock,
      accent: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'Open Action Items',
      value: summary.pendingActionItems,
      sub: 'Postmortem follow-ups',
      icon: CheckSquare,
      accent: 'text-amber-600 bg-amber-50',
    },
  ];

  const severityRows = [
    { key: 'SEV-1', color: 'bg-red-500' },
    { key: 'SEV-2', color: 'bg-orange-500' },
    { key: 'SEV-3', color: 'bg-amber-400' },
    { key: 'SEV-4', color: 'bg-sky-500' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Operations Overview
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time reliability posture across services, active incidents, and postmortem tasks.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center whitespace-nowrap shrink-0 gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="inline-flex items-center whitespace-nowrap shrink-0 gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Declare Incident
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(({ label, value, sub, icon: Icon, accent }) => (
          <div
            key={label}
            className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-start justify-between"
          >
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
              <p className="mt-2 text-3xl font-bold text-slate-900 tracking-tight">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{sub}</p>
            </div>
            <div className={`p-2.5 rounded-lg ${accent}`}>
              <Icon className="w-5 h-5" />
            </div>
          </div>
        ))}
      </div>

      {/* Active Incidents + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Active Incidents</h2>
            <Link
              to="/incidents"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {activeIncidents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No active incidents right now. All services operational.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {activeIncidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="block px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">
                        {inc.incidentKey}
                      </span>
                      <SeverityBadge severity={inc.severity} />
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {inc.title}
                      </span>
                    </div>
                    <StatusBadge status={inc.status} />
                  </div>
                  <div className="mt-1.5 flex items-center gap-3 text-xs text-slate-500">
                    <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-700">
                      {inc.service}
                    </span>
                    <span>Detected {formatRelativeTime(inc.detectedAt)}</span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Breakdown Panels */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="font-semibold text-slate-900 mb-4">By Severity</h2>
            <div className="space-y-3">
              {severityRows.map(({ key, color }) => {
                const count = bySeverity[key] || 0;
                const pct =
                  summary.totalIncidents > 0
                    ? Math.round((count / summary.totalIncidents) * 100)
                    : 0;
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono font-semibold text-slate-700">{key}</span>
                      <span className="text-slate-500">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
            <h2 className="font-semibold text-slate-900 mb-4">Most Impacted Services</h2>
            {topServices.length === 0 ? (
              <p className="text-xs text-slate-500">No service data yet.</p>
            ) : (
              <div className="space-y-3">
                {topServices.map(({ service, count }) => (
                  <div key={service}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-mono text-slate-700">{service}</span>
                      <span className="font-semibold text-slate-900">{count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${Math.round((count / maxServiceCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Timeline Activity */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="font-semibold text-slate-900">Recent Incident Activity</h2>
        </div>
        {recentActivity.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 text-center">No recent activity yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivity.map((event, idx) => (
              <Link
                key={`${event.incidentId}-${idx}`}
                to={`/incidents/${event.incidentId}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 hover:bg-slate-50 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs font-semibold text-indigo-600 shrink-0">
                    {event.incidentKey}
                  </span>
                  <span className="text-sm text-slate-700 truncate">{event.message}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500 shrink-0">
                  <span>{event.authorName}</span>
                  <span>•</span>
                  <span>{formatRelativeTime(event.createdAt)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <IncidentFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateIncident}
        runbooks={runbooks}
        submitting={submitting}
      />
    </div>
  );
}
