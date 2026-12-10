import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from './Modal';

const EMPTY_STEP = { title: '', command: '', notes: '' };

export function RunbookFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  submitting = false,
}) {
  const [title, setTitle] = useState('');
  const [service, setService] = useState('');
  const [severityLevel, setSeverityLevel] = useState('ALL');
  const [summary, setSummary] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [steps, setSteps] = useState([{ ...EMPTY_STEP }]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      if (initialData) {
        setTitle(initialData.title || '');
        setService(initialData.service || '');
        setSeverityLevel(initialData.severityLevel || 'ALL');
        setSummary(initialData.summary || '');
        setTagsInput((initialData.tags || []).join(', '));
        setSteps(
          initialData.steps?.length
            ? initialData.steps.map((s) => ({
                title: s.title || '',
                command: s.command || '',
                notes: s.notes || '',
              }))
            : [{ ...EMPTY_STEP }]
        );
      } else {
        setTitle('');
        setService('');
        setSeverityLevel('ALL');
        setSummary('');
        setTagsInput('');
        setSteps([{ ...EMPTY_STEP }]);
      }
    }
  }, [isOpen, initialData]);

  const updateStep = (index, field, value) => {
    setSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, [field]: value } : step))
    );
  };

  const addStep = () => setSteps((prev) => [...prev, { ...EMPTY_STEP }]);

  const removeStep = (index) => {
    if (steps.length === 1) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanedSteps = steps
      .map((s) => ({
        title: s.title.trim(),
        command: s.command.trim(),
        notes: s.notes.trim(),
      }))
      .filter((s) => s.title.length >= 2);

    if (cleanedSteps.length === 0) {
      setError('Add at least one step with a title.');
      return;
    }

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await onSubmit({
        title: title.trim(),
        service: service.trim(),
        severityLevel,
        summary: summary.trim(),
        steps: cleanedSteps,
        tags,
      });
    } catch (err) {
      setError(err.message || 'Failed to save runbook');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Edit Runbook' : 'Create Operational Runbook'}
      subtitle="Document repeatable triage commands and recovery steps for on-call responders."
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Runbook Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., Auth API 5xx Spike Recovery"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Target Severity
            </label>
            <select
              value={severityLevel}
              onChange={(e) => setSeverityLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Severities</option>
              <option value="SEV-1">SEV-1</option>
              <option value="SEV-2">SEV-2</option>
              <option value="SEV-3">SEV-3</option>
              <option value="SEV-4">SEV-4</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Service *
            </label>
            <input
              type="text"
              required
              placeholder="e.g., auth-api"
              value={service}
              onChange={(e) => setService(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              placeholder="e.g., kubernetes, redis, rollback"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Summary *</label>
          <textarea
            rows={2}
            required
            placeholder="When should responders use this runbook?"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="block text-sm font-semibold text-slate-800">
              Diagnostic &amp; Mitigation Steps *
            </label>
            <button
              type="button"
              onClick={addStep}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Step
            </button>
          </div>

          {steps.map((step, index) => (
            <div
              key={index}
              className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Step {index + 1}
                </span>
                {steps.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStep(index)}
                    className="text-slate-400 hover:text-red-600 p-1"
                    aria-label={`Remove step ${index + 1}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <input
                type="text"
                required
                placeholder="Step title (e.g., Check pod health in production)"
                value={step.title}
                onChange={(e) => updateStep(index, 'title', e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 bg-white text-sm"
              />
              <input
                type="text"
                placeholder="CLI command (optional, e.g., kubectl get pods -n prod)"
                value={step.command}
                onChange={(e) => updateStep(index, 'command', e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 bg-slate-900 text-emerald-300 font-mono text-xs placeholder:text-slate-500"
              />
              <input
                type="text"
                placeholder="Notes or expected output (optional)"
                value={step.notes}
                onChange={(e) => updateStep(index, 'notes', e.target.value)}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : initialData ? 'Update Runbook' : 'Create Runbook'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
