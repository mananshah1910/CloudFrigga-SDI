import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Check, Copy, Edit3, Plus, Search, Trash2 } from 'lucide-react';
import { api } from '../api/client';
import { SeverityBadge } from '../components/Badge';
import { RunbookFormModal } from '../components/RunbookFormModal';
import { useToast } from '../context/ToastContext';
import { formatDateTime } from '../utils/format';

export function RunbooksPage() {
  const { addToast } = useToast();
  const [runbooks, setRunbooks] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [service, setService] = useState('all');
  const [copiedId, setCopiedId] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRunbook, setEditingRunbook] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const loadRunbooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.listRunbooks({ search: search.trim(), service });
      setRunbooks(res.items || []);
      setServices(res.services || []);
    } catch (err) {
      setError(err.message || 'Failed to load runbooks');
    } finally {
      setLoading(false);
    }
  }, [search, service]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRunbooks();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadRunbooks]);

  const handleSave = async (payload) => {
    setSubmitting(true);
    try {
      if (editingRunbook) {
        await api.updateRunbook(editingRunbook._id, payload);
        addToast('Runbook updated');
      } else {
        await api.createRunbook(payload);
        addToast('Runbook created');
      }
      setIsModalOpen(false);
      setEditingRunbook(null);
      await loadRunbooks();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (rb) => {
    if (!window.confirm(`Delete runbook "${rb.title}"?`)) return;
    try {
      await api.deleteRunbook(rb._id);
      addToast('Runbook deleted');
      await loadRunbooks();
    } catch (err) {
      addToast(err.message || 'Failed to delete runbook', 'error');
    }
  };

  const handleCopy = async (id, command) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      addToast('Failed to copy command', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Operational Runbooks
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Standardized diagnostic commands and recovery playbooks linked to active incidents.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingRunbook(null);
            setIsModalOpen(true);
          }}
          className="inline-flex items-center whitespace-nowrap shrink-0 gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 shadow-sm self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          New Runbook
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search runbooks by title, service, or tags..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          aria-label="Filter runbooks by service"
          value={service}
          onChange={(e) => setService(e.target.value)}
          className="sm:w-52 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
        >
          <option value="all">All Services</option>
          {services.map((svc) => (
            <option key={svc} value={svc}>
              {svc}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      ) : loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Loading runbooks...
        </div>
      ) : runbooks.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-700">No runbooks found.</p>
          <p className="text-xs text-slate-500">Create your first operational playbook to speed up incident triage.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {runbooks.map((rb) => (
            <div
              key={rb._id}
              className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold bg-slate-100 text-slate-800 px-2 py-0.5 rounded">
                        {rb.service}
                      </span>
                      <SeverityBadge severity={rb.severityLevel} />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900">{rb.title}</h2>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRunbook(rb);
                        setIsModalOpen(true);
                      }}
                      title="Edit runbook"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rb)}
                      title="Delete runbook"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{rb.summary}</p>

                <div className="space-y-2 pt-1">
                  {(rb.steps || []).map((step, index) => {
                    const copyKey = `${rb._id}-${index}`;
                    return (
                      <div
                        key={step._id || index}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-1.5"
                      >
                        <div className="text-xs font-semibold text-slate-800">
                          {index + 1}. {step.title}
                        </div>
                        {step.command && (
                          <div className="flex items-center gap-2 bg-slate-900 text-emerald-300 rounded px-2.5 py-1.5 font-mono text-[11px]">
                            <code className="flex-1 overflow-x-auto">{step.command}</code>
                            <button
                              type="button"
                              onClick={() => handleCopy(copyKey, step.command)}
                              title="Copy command"
                              className="text-slate-400 hover:text-white shrink-0"
                            >
                              {copiedId === copyKey ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                        {step.notes && <p className="text-[11px] text-slate-500">{step.notes}</p>}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <div className="flex flex-wrap gap-1.5">
                  {(rb.tags || []).map((tag) => (
                    <span
                      key={tag}
                      className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
                <span>Reviewed {formatDateTime(rb.lastReviewedAt || rb.updatedAt)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <RunbookFormModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRunbook(null);
        }}
        onSubmit={handleSave}
        initialData={editingRunbook}
        submitting={submitting}
      />
    </div>
  );
}
