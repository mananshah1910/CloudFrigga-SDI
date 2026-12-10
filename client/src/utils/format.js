export const SEVERITY_STYLES = {
  'SEV-1': 'bg-red-100 text-red-800 border-red-200',
  'SEV-2': 'bg-orange-100 text-orange-800 border-orange-200',
  'SEV-3': 'bg-amber-100 text-amber-800 border-amber-200',
  'SEV-4': 'bg-sky-100 text-sky-800 border-sky-200',
  ALL: 'bg-slate-100 text-slate-700 border-slate-200',
};

export const STATUS_STYLES = {
  open: 'bg-rose-50 text-rose-700 border-rose-200',
  investigating: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  mitigated: 'bg-amber-50 text-amber-700 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

export const STATUS_LABELS = {
  open: 'Open',
  investigating: 'Investigating',
  mitigated: 'Mitigated',
  resolved: 'Resolved',
};

export const ALLOWED_NEXT_STATUSES = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['open', 'mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

export function formatRelativeTime(isoDate) {
  if (!isoDate) return '—';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function formatDateTime(isoDate) {
  if (!isoDate) return '—';
  return new Date(isoDate).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDurationMinutes(minutes) {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes}m`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function formatPostmortemMarkdown(incident, resolutionMinutes) {
  const statusLabel = STATUS_LABELS[incident.status] || incident.status;
  const mttr =
    incident.resolvedAt && resolutionMinutes !== null && resolutionMinutes !== undefined
      ? formatDurationMinutes(resolutionMinutes)
      : 'In progress';

  const timelineLines = (incident.timeline || []).map(
    (entry) =>
      `- **${new Date(entry.createdAt).toISOString()}** [${entry.type.replace('_', ' ')}] (${entry.authorName}): ${entry.message}`
  );

  const actionLines = (incident.actionItems || []).map(
    (item) =>
      `- [${item.status === 'done' ? 'x' : ' '}] ${item.title} _(Owner: ${item.owner || 'Unassigned'}, Status: ${item.status.replace('_', ' ')})_`
  );

  return [
    `# Postmortem: ${incident.incidentKey} — ${incident.title}`,
    '',
    `- **Service:** ${incident.service} (${incident.environment})`,
    `- **Severity:** ${incident.severity}`,
    `- **Status:** ${statusLabel}`,
    `- **Assignee:** ${incident.assigneeName || 'Unassigned'}`,
    `- **MTTR:** ${mttr}`,
    '',
    '## Summary & Impact',
    incident.description || '_No description recorded._',
    '',
    '## Root Cause',
    incident.rootCause?.trim() || '_Pending root cause analysis._',
    '',
    '## Timeline',
    ...(timelineLines.length ? timelineLines : ['_No timeline entries recorded._']),
    '',
    '## Action Items',
    ...(actionLines.length ? actionLines : ['_No follow-up action items recorded._']),
  ].join('\n');
}
