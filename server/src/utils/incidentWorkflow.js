export const INCIDENT_STATUSES = ['open', 'investigating', 'mitigated', 'resolved'];
export const INCIDENT_SEVERITIES = ['SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'];

/**
 * Valid status transitions for an incident lifecycle.
 * Allows forward progression and re-opening from mitigated/resolved if symptoms return.
 */
export const ALLOWED_TRANSITIONS = {
  open: ['investigating', 'mitigated', 'resolved'],
  investigating: ['open', 'mitigated', 'resolved'],
  mitigated: ['investigating', 'resolved'],
  resolved: ['investigating'],
};

export function canTransitionStatus(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return true;
  const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
  return allowed.includes(nextStatus);
}

/**
 * Computes Mean Time To Resolve (in minutes) for a resolved incident.
 */
export function calculateResolutionMinutes(detectedAt, resolvedAt) {
  if (!detectedAt || !resolvedAt) return null;
  const diffMs = new Date(resolvedAt).getTime() - new Date(detectedAt).getTime();
  if (diffMs < 0) return 0;
  return Math.round(diffMs / 60000);
}
