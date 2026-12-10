import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EnvironmentBadge, SeverityBadge, StatusBadge } from '../components/Badge';
import { formatDurationMinutes, formatPostmortemMarkdown } from '../utils/format';

describe('Badge components & format utilities', () => {
  it('renders severity, status, and environment badges with readable labels', () => {
    render(
      <div>
        <SeverityBadge severity="SEV-1" />
        <StatusBadge status="investigating" />
        <EnvironmentBadge environment="production" />
      </div>
    );

    expect(screen.getByText('SEV-1')).toBeInTheDocument();
    expect(screen.getByText('Investigating')).toBeInTheDocument();
    expect(screen.getByText('production')).toBeInTheDocument();
  });

  it('formats MTTR durations cleanly', () => {
    expect(formatDurationMinutes(null)).toBe('—');
    expect(formatDurationMinutes(45)).toBe('45m');
    expect(formatDurationMinutes(60)).toBe('1h');
    expect(formatDurationMinutes(135)).toBe('2h 15m');
  });

  it('formats postmortem Markdown for both resolved and open incidents', () => {
    const resolvedMd = formatPostmortemMarkdown(
      {
        incidentKey: 'INC-1001',
        title: 'Auth 502 spike',
        service: 'auth-api',
        environment: 'production',
        severity: 'SEV-1',
        status: 'resolved',
        assigneeName: 'Alex Rivera',
        resolvedAt: '2026-12-10T10:00:00.000Z',
        description: '5% HTTP 502 on login.',
        rootCause: 'Redis pool timeout.',
        timeline: [
          {
            type: 'mitigation',
            authorName: 'Alex Rivera',
            message: 'Rolled back deployment.',
            createdAt: '2026-12-10T09:45:00.000Z',
          },
        ],
        actionItems: [
          { title: 'Add Redis circuit breaker', owner: 'Alex Rivera', status: 'done' },
          { title: 'Add canary gate', owner: 'Priya Nair', status: 'open' },
        ],
      },
      90
    );

    expect(resolvedMd).toContain('# Postmortem: INC-1001 — Auth 502 spike');
    expect(resolvedMd).toContain('- **MTTR:** 1h 30m');
    expect(resolvedMd).toContain('Redis pool timeout.');
    expect(resolvedMd).toContain('- [x] Add Redis circuit breaker');
    expect(resolvedMd).toContain('- [ ] Add canary gate');

    const openMd = formatPostmortemMarkdown(
      {
        incidentKey: 'INC-1002',
        title: 'Queue lag',
        service: 'billing-worker',
        environment: 'staging',
        severity: 'SEV-2',
        status: 'open',
        description: 'Queue depth > 5000.',
        rootCause: '',
        timeline: [],
        actionItems: [],
      },
      null
    );

    expect(openMd).toContain('- **MTTR:** In progress');
    expect(openMd).toContain('_Pending root cause analysis._');
    expect(openMd).toContain('_No follow-up action items recorded._');
  });
});
