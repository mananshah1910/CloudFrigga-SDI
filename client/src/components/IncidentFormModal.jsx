import { useEffect, useState } from 'react';
import { Modal } from './Modal';

const INITIAL_STATE = {
  title: '',
  service: '',
  environment: 'production',
  severity: 'SEV-2',
  assigneeName: '',
  runbook: '',
  description: '',
  tagsInput: '',
};

export function IncidentFormModal({
  isOpen,
  onClose,
  onSubmit,
  runbooks = [],
  initialData = null,
  submitting = false,
}) {
  const [form, setForm] = useState(INITIAL_STATE);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setError('');
      if (initialData) {
        setForm({
          title: initialData.title || '',
          service: initialData.service || '',
          environment: initialData.environment || 'production',
          severity: initialData.severity || 'SEV-2',
          assigneeName: initialData.assigneeName || '',
          runbook: initialData.runbook?._id || initialData.runbook || '',
          description: initialData.description || '',
          tagsInput: (initialData.tags || []).join(', '),
        });
      } else {
        setForm(INITIAL_STATE);
      }
    }
  }, [isOpen, initialData]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 4) {
      setError('Incident title must be at least 4 characters.');
      return;
    }
    if (form.service.trim().length < 2) {
      setError('Please specify the affected service.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Please provide at least 10 characters describing impact and symptoms.');
      return;
    }

    const tags = form.tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    try {
      await onSubmit({
        title: form.title.trim(),
        service: form.service.trim(),
        environment: form.environment,
        severity: form.severity,
        assigneeName: form.assigneeName.trim() || undefined,
        runbook: form.runbook || null,
        description: form.description.trim(),
        tags,
      });
    } catch (err) {
      setError(err.message || 'Failed to save incident');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? `Edit ${initialData.incidentKey}` : 'Declare New Incident'}
      subtitle="Log service impact, assign an owner, and optionally attach a triage runbook."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <div>
          <label htmlFor="inc-title" className="block text-sm font-medium text-slate-700 mb-1">
            Incident Title *
          </label>
          <input
            id="inc-title"
            name="title"
            type="text"
            required
            placeholder="e.g., Elevated 502 error rate on /oauth/token endpoint"
            value={form.title}
            onChange={handleChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="inc-service" className="block text-sm font-medium text-slate-700 mb-1">
              Affected Service *
            </label>
            <input
              id="inc-service"
              name="service"
              type="text"
              required
              placeholder="e.g., auth-api"
              value={form.service}
              onChange={handleChange}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="inc-severity" className="block text-sm font-medium text-slate-700 mb-1">
              Severity
            </label>
            <select
              id="inc-severity"
              name="severity"
              value={form.severity}
              onChange={handleChange}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="SEV-1">SEV-1 — Critical Outage</option>
              <option value="SEV-2">SEV-2 — Major Degradation</option>
              <option value="SEV-3">SEV-3 — Partial / Minor</option>
              <option value="SEV-4">SEV-4 — Informational</option>
            </select>
          </div>

          <div>
            <label htmlFor="inc-env" className="block text-sm font-medium text-slate-700 mb-1">
              Environment
            </label>
            <select
              id="inc-env"
              name="environment"
              value={form.environment}
              onChange={handleChange}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="inc-assignee" className="block text-sm font-medium text-slate-700 mb-1">
              Incident Commander / Assignee
            </label>
            <input
              id="inc-assignee"
              name="assigneeName"
              type="text"
              placeholder="Defaults to you if left blank"
              value={form.assigneeName}
              onChange={handleChange}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="inc-runbook" className="block text-sm font-medium text-slate-700 mb-1">
              Linked Runbook
            </label>
            <select
              id="inc-runbook"
              name="runbook"
              value={form.runbook}
              onChange={handleChange}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">None</option>
              {runbooks.map((rb) => (
                <option key={rb._id} value={rb._id}>
                  [{rb.service}] {rb.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="inc-desc" className="block text-sm font-medium text-slate-700 mb-1">
            Impact &amp; Symptoms *
          </label>
          <textarea
            id="inc-desc"
            name="description"
            rows={4}
            required
            placeholder="Describe what alerts fired, customer-facing symptoms, and affected regions..."
            value={form.description}
            onChange={handleChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label htmlFor="inc-tags" className="block text-sm font-medium text-slate-700 mb-1">
            Tags (comma-separated)
          </label>
          <input
            id="inc-tags"
            name="tagsInput"
            type="text"
            placeholder="e.g., oauth, us-east-1, regression"
            value={form.tagsInput}
            onChange={handleChange}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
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
            className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 transition-colors"
          >
            {submitting
              ? 'Saving...'
              : initialData
              ? 'Save Changes'
              : 'Declare Incident'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
