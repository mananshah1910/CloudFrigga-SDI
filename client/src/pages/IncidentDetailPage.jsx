import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Edit3,
  FileText,
  MessageSquarePlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { EnvironmentBadge, SeverityBadge, StatusBadge } from '../components/Badge';
import { IncidentFormModal } from '../components/IncidentFormModal';
import { useToast } from '../context/ToastContext';
import {
  ALLOWED_NEXT_STATUSES,
  STATUS_LABELS,
  formatDateTime,
  formatDurationMinutes,
  formatPostmortemMarkdown,
} from '../utils/format';

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [resolutionMinutes, setResolutionMinutes] = useState(null);
  const [runbooks, setRunbooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Status transition & edit modal
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Root cause editor
  const [rootCauseDraft, setRootCauseDraft] = useState('');
  const [savingRca, setSavingRca] = useState(false);

  // Timeline form
  const [timelineType, setTimelineType] = useState('note');
  const [timelineMessage, setTimelineMessage] = useState('');
  const [postingTimeline, setPostingTimeline] = useState(false);

  // Action item form
  const [actionTitle, setActionTitle] = useState('');
  const [actionOwner, setActionOwner] = useState('');
  const [addingAction, setAddingAction] = useState(false);

  // Persisted runbook step toggle & copy states
  const [togglingStepId, setTogglingStepId] = useState(null);
  const [copiedStepId, setCopiedStepId] = useState(null);

  const loadIncident = useCallback(async () => {
    setError('');
    try {
      const [incRes, rbRes] = await Promise.all([api.getIncident(id), api.listRunbooks()]);
      setIncident(incRes.incident);
      setResolutionMinutes(incRes.resolutionMinutes);
      setRootCauseDraft(incRes.incident.rootCause || '');
      setRunbooks(rbRes.items || []);
    } catch (err) {
      setError(err.message || 'Failed to load incident');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleStatusTransition = async (nextStatus) => {
    setUpdatingStatus(true);
    try {
      const res = await api.updateIncident(id, {
        status: nextStatus,
        statusNote: statusNote.trim() || undefined,
      });
      setIncident(res.incident);
      setResolutionMinutes(res.resolutionMinutes);
      setStatusNote('');
      addToast(`Status updated to ${STATUS_LABELS[nextStatus]}`);
    } catch (err) {
      addToast(err.message || 'Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleEditSubmit = async (payload) => {
    setSavingEdit(true);
    try {
      const res = await api.updateIncident(id, payload);
      setIncident(res.incident);
      setResolutionMinutes(res.resolutionMinutes);
      setIsEditOpen(false);
      addToast('Incident details updated');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteIncident = async () => {
    if (!window.confirm(`Delete ${incident.incidentKey}? This action cannot be undone.`)) return;
    try {
      await api.deleteIncident(id);
      addToast(`Deleted ${incident.incidentKey}`);
      navigate('/incidents');
    } catch (err) {
      addToast(err.message || 'Failed to delete incident', 'error');
    }
  };

  const handleSaveRootCause = async (e) => {
    e.preventDefault();
    setSavingRca(true);
    try {
      const res = await api.updateIncident(id, { rootCause: rootCauseDraft });
      setIncident(res.incident);
      addToast('Root cause summary saved');
    } catch (err) {
      addToast(err.message || 'Failed to save root cause', 'error');
    } finally {
      setSavingRca(false);
    }
  };

  const handleAddTimeline = async (e) => {
    e.preventDefault();
    if (timelineMessage.trim().length < 3) return;
    setPostingTimeline(true);
    try {
      const res = await api.addTimelineEntry(id, {
        type: timelineType,
        message: timelineMessage.trim(),
      });
      setIncident((prev) => ({ ...prev, timeline: res.timeline }));
      setTimelineMessage('');
      addToast('Timeline entry added');
    } catch (err) {
      addToast(err.message || 'Failed to add timeline entry', 'error');
    } finally {
      setPostingTimeline(false);
    }
  };

  const handleAddActionItem = async (e) => {
    e.preventDefault();
    if (actionTitle.trim().length < 3) return;
    setAddingAction(true);
    try {
      const res = await api.addActionItem(id, {
        title: actionTitle.trim(),
        owner: actionOwner.trim() || undefined,
      });
      setIncident((prev) => ({ ...prev, actionItems: res.actionItems }));
      setActionTitle('');
      setActionOwner('');
      addToast('Action item added');
    } catch (err) {
      addToast(err.message || 'Failed to add action item', 'error');
    } finally {
      setAddingAction(false);
    }
  };

  const handleCycleActionStatus = async (item) => {
    const order = ['open', 'in_progress', 'done'];
    const next = order[(order.indexOf(item.status) + 1) % order.length];
    try {
      const res = await api.updateActionItem(id, item._id, { status: next });
      setIncident((prev) => ({ ...prev, actionItems: res.actionItems }));
    } catch (err) {
      addToast(err.message || 'Failed to update action item', 'error');
    }
  };

  const handleDeleteActionItem = async (itemId) => {
    try {
      const res = await api.deleteActionItem(id, itemId);
      setIncident((prev) => ({ ...prev, actionItems: res.actionItems }));
      addToast('Action item removed');
    } catch (err) {
      addToast(err.message || 'Failed to delete action item', 'error');
    }
  };

  const copyCommand = async (stepId, command) => {
    try {
      await navigator.clipboard.writeText(command);
      setCopiedStepId(stepId);
      setTimeout(() => setCopiedStepId(null), 1500);
    } catch {
      addToast('Could not copy command', 'error');
    }
  };

  const handleToggleRunbookStep = async (stepId) => {
    setTogglingStepId(stepId);
    try {
      const res = await api.toggleRunbookStep(id, stepId);
      setIncident((prev) => ({
        ...prev,
        completedRunbookStepIds: res.completedRunbookStepIds,
      }));
    } catch (err) {
      addToast(err.message || 'Failed to save runbook step progress', 'error');
    } finally {
      setTogglingStepId(null);
    }
  };

  const handleCopyPostmortem = async () => {
    try {
      const markdown = formatPostmortemMarkdown(incident, resolutionMinutes);
      await navigator.clipboard.writeText(markdown);
      setCopiedStepId('postmortem');
      setTimeout(() => setCopiedStepId(null), 1500);
      addToast('Postmortem report copied as Markdown');
    } catch {
      addToast('Could not copy postmortem report', 'error');
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-sm text-slate-500">Loading incident workspace...</div>
    );
  }

  if (error || !incident) {
    return (
      <div className="space-y-4">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700 font-medium"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Incidents
        </Link>
        <div className="p-6 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
          {error || 'Incident not found.'}
        </div>
      </div>
    );
  }

  const nextStatuses = ALLOWED_NEXT_STATUSES[incident.status] || [];

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Incidents
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPostmortem}
            className="inline-flex items-center whitespace-nowrap gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
            disabled={copiedStepId === 'postmortem'}
          >
            {copiedStepId === 'postmortem' ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="ml-1">Copied!</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" /> Copy Postmortem
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="inline-flex items-center whitespace-nowrap gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Edit3 className="w-4 h-4" /> Edit
          </button>
          <button
            type="button"
            onClick={handleDeleteIncident}
            className="inline-flex items-center whitespace-nowrap gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-sm font-medium text-red-700 hover:bg-red-100"
          >
            <Trash2 className="w-4 h-4" /> Delete
          </button>
        </div>
      </div>

      {/* Incident Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-sm font-bold text-indigo-600">
            {incident.incidentKey}
          </span>
          <SeverityBadge severity={incident.severity} />
          <StatusBadge status={incident.status} />
          <EnvironmentBadge environment={incident.environment} />
          <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
            {incident.service}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{incident.title}</h1>
        <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
          {incident.description}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
          <div>
            <span className="text-slate-400 block">Assignee</span>
            <span className="font-medium text-slate-800">{incident.assigneeName}</span>
          </div>
          <div>
            <span className="text-slate-400 block">Detected</span>
            <span className="font-medium text-slate-800">
              {formatDateTime(incident.detectedAt)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Mitigated</span>
            <span className="font-medium text-slate-800">
              {formatDateTime(incident.mitigatedAt)}
            </span>
          </div>
          <div>
            <span className="text-slate-400 block">Resolution (MTTR)</span>
            <span className="font-medium text-slate-800">
              {incident.resolvedAt
                ? `${formatDurationMinutes(resolutionMinutes)} (${formatDateTime(
                    incident.resolvedAt
                  )})`
                : 'In progress'}
            </span>
          </div>
        </div>

        {/* Status Transition Bar */}
        <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
          <input
            type="text"
            placeholder="Optional note for status change (logged to timeline)..."
            value={statusNote}
            onChange={(e) => setStatusNote(e.target.value)}
            className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex flex-wrap items-center gap-2">
            {nextStatuses.map((st) => (
              <button
                key={st}
                type="button"
                disabled={updatingStatus}
                onClick={() => handleStatusTransition(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${
                  st === 'resolved'
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : st === 'mitigated'
                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                Mark {STATUS_LABELS[st]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Timeline & Root Cause */}
        <div className="lg:col-span-7 space-y-6">
          {/* Incident Timeline */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" />
              Incident Timeline ({incident.timeline?.length || 0})
            </h2>

            <form onSubmit={handleAddTimeline} className="space-y-2.5 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Timeline entry type"
                  value={timelineType}
                  onChange={(e) => setTimelineType(e.target.value)}
                  className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium"
                >
                  <option value="note">Investigation Note</option>
                  <option value="mitigation">Mitigation Action</option>
                  <option value="root_cause">Root Cause Finding</option>
                </select>
                <span className="text-xs text-slate-500">
                  Logged chronologically with your name and timestamp
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  placeholder="Share findings, metrics observed, or mitigation steps taken..."
                  value={timelineMessage}
                  onChange={(e) => setTimelineMessage(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={postingTimeline}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                >
                  <MessageSquarePlus className="w-4 h-4" /> Post
                </button>
              </div>
            </form>

            <ol className="relative border-l border-slate-200 ml-2.5 space-y-4">
              {[...(incident.timeline || [])].reverse().map((entry, idx) => (
                <li key={entry._id || idx} className="ml-5">
                  <span
                    className={`absolute -left-1.5 mt-1.5 w-3 h-3 rounded-full border-2 border-white ${
                      entry.type === 'mitigation'
                        ? 'bg-emerald-500'
                        : entry.type === 'status_change'
                        ? 'bg-indigo-500'
                        : entry.type === 'root_cause'
                        ? 'bg-amber-500'
                        : 'bg-slate-400'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">{entry.authorName}</span>
                    <span className="uppercase font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {entry.type.replace('_', ' ')}
                    </span>
                    <span>{formatDateTime(entry.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-800">{entry.message}</p>
                </li>
              ))}
            </ol>
          </div>

          {/* Root Cause Summary */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h2 className="font-semibold text-slate-900">Root Cause &amp; Postmortem Summary</h2>
            <form onSubmit={handleSaveRootCause} className="space-y-3">
              <textarea
                rows={4}
                placeholder="Document the technical root cause, contributing factors, and what prevented earlier detection..."
                value={rootCauseDraft}
                onChange={(e) => setRootCauseDraft(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingRca}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  {savingRca ? 'Saving...' : 'Save Root Cause'}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Linked Runbook & Postmortem Action Items */}
        <div className="lg:col-span-5 space-y-6">
          {/* Linked Runbook Panel */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-indigo-600" />
                Linked Runbook
              </h2>
              <Link
                to="/runbooks"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Browse library
              </Link>
            </div>

            {!incident.runbook ? (
              <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-center space-y-2">
                <p className="text-xs text-slate-600">No runbook attached to this incident.</p>
                <button
                  type="button"
                  onClick={() => setIsEditOpen(true)}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  Attach a runbook via Edit
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {incident.runbook.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">{incident.runbook.summary}</p>
                </div>

                <div className="space-y-2.5">
                  {(incident.runbook.steps || []).map((step, index) => {
                    const stepId = step._id || String(index);
                    const checked = (incident.completedRunbookStepIds || []).includes(stepId);
                    return (
                      <div
                        key={stepId}
                        className={`p-3 rounded-lg border transition-colors ${
                          checked
                            ? 'bg-emerald-50/60 border-emerald-200'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={togglingStepId === stepId}
                            onChange={() => handleToggleRunbookStep(stepId)}
                            className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <div className="flex-1 min-w-0">
                            <span
                              className={`text-xs font-semibold block ${
                                checked ? 'line-through text-slate-500' : 'text-slate-800'
                              }`}
                            >
                              {index + 1}. {step.title}
                            </span>
                            {step.notes && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{step.notes}</p>
                            )}
                          </div>
                        </label>
                        {step.command && (
                          <div className="mt-2 flex items-center gap-2 bg-slate-900 text-emerald-300 rounded-md px-2.5 py-1.5 font-mono text-[11px]">
                            <code className="flex-1 overflow-x-auto">{step.command}</code>
                            <button
                              type="button"
                              onClick={() => copyCommand(stepId, step.command)}
                              title="Copy command"
                              className="text-slate-400 hover:text-white shrink-0"
                            >
                              {copiedStepId === stepId ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Postmortem Action Items */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="font-semibold text-slate-900">
              Postmortem Action Items ({incident.actionItems?.length || 0})
            </h2>

            <form onSubmit={handleAddActionItem} className="space-y-2">
              <input
                type="text"
                required
                minLength={3}
                placeholder="Follow-up remediation task..."
                value={actionTitle}
                onChange={(e) => setActionTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Owner (defaults to you)"
                  value={actionOwner}
                  onChange={(e) => setActionOwner(e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={addingAction}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </form>

            {(incident.actionItems || []).length === 0 ? (
              <p className="text-xs text-slate-500">
                No follow-up action items recorded yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {incident.actionItems.map((item) => (
                  <li key={item._id} className="py-2.5 flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleCycleActionStatus(item)}
                      title="Click to cycle status (Open → In Progress → Done)"
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0 group"
                    >
                      {item.status === 'done' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                      ) : item.status === 'in_progress' ? (
                        <Clock className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 mt-0.5 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            item.status === 'done'
                              ? 'line-through text-slate-400'
                              : 'text-slate-800'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Owner: {item.owner} •{' '}
                          <span className="capitalize">{item.status.replace('_', ' ')}</span>
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteActionItem(item._id)}
                      aria-label="Delete action item"
                      className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <IncidentFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
        runbooks={runbooks}
        initialData={incident}
        submitting={savingEdit}
      />
    </div>
  );
}
