import { SEVERITY_STYLES, STATUS_LABELS, STATUS_STYLES } from '../utils/format';

export function SeverityBadge({ severity }) {
  const style = SEVERITY_STYLES[severity] || SEVERITY_STYLES['SEV-3'];
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded-md text-xs font-semibold font-mono border ${style}`}
    >
      {severity}
    </span>
  );
}

export function StatusBadge({ status }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.open;
  const label = STATUS_LABELS[status] || status;
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === 'open'
            ? 'bg-rose-500'
            : status === 'investigating'
            ? 'bg-indigo-500'
            : status === 'mitigated'
            ? 'bg-amber-500'
            : 'bg-emerald-500'
        }`}
      />
      {label}
    </span>
  );
}

export function EnvironmentBadge({ environment }) {
  const colors = {
    production: 'bg-slate-900 text-slate-100',
    staging: 'bg-violet-100 text-violet-800',
    development: 'bg-slate-100 text-slate-700',
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap shrink-0 px-2 py-0.5 rounded text-[11px] font-medium uppercase tracking-wide ${
        colors[environment] || colors.production
      }`}
    >
      {environment}
    </span>
  );
}
