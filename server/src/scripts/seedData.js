import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Runbook } from '../models/Runbook.js';
import { Incident } from '../models/Incident.js';
import { getNextIncidentKey, resetIncidentCounter } from '../models/Counter.js';

export const DEMO_CREDENTIALS = {
  email: 'demo@incidentpulse.dev',
  password: 'DemoPass123!',
};

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      User.deleteMany({}),
      resetIncidentCounter(0),
    ]);
  }

  let demoUser = await User.findOne({ email: DEMO_CREDENTIALS.email });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash(DEMO_CREDENTIALS.password, 10);
    demoUser = await User.create({
      name: 'Alex Rivera',
      email: DEMO_CREDENTIALS.email,
      passwordHash,
      role: 'lead',
    });
  }

  let secondUser = await User.findOne({ email: 'priya@incidentpulse.dev' });
  if (!secondUser) {
    const passwordHash = await bcrypt.hash('DemoPass123!', 10);
    secondUser = await User.create({
      name: 'Priya Nair',
      email: 'priya@incidentpulse.dev',
      passwordHash,
      role: 'engineer',
    });
  }

  const runbooks = await Runbook.insertMany([
    {
      title: 'Auth API 5xx Spike & Token Signing Recovery',
      service: 'auth-api',
      severityLevel: 'SEV-1',
      summary:
        'Rapid triage and mitigation checklist when authentication error rates exceed 2% or JWKS rotation fails.',
      tags: ['auth', 'jwt', 'kubernetes', 'on-call'],
      owner: demoUser._id,
      steps: [
        {
          title: 'Inspect error rate & pod restarts in auth namespace',
          command: 'kubectl get pods -n auth-prod -l app=auth-api',
          notes: 'Check for CrashLoopBackOff or OOMKilled events across replicas.',
        },
        {
          title: 'Verify Redis session store connectivity',
          command: 'redis-cli -h auth-redis.internal ping',
          notes: 'Expect PONG in <5ms. If timeout, fail over to replica endpoint.',
        },
        {
          title: 'Roll back latest deployment if correlated with release',
          command: 'kubectl rollout undo deployment/auth-api -n auth-prod',
          notes: 'Notify #incidents Slack channel before triggering rollback.',
        },
      ],
    },
    {
      title: 'PostgreSQL Connection Pool Exhaustion Mitigation',
      service: 'postgres-primary',
      severityLevel: 'SEV-1',
      summary:
        'Steps to diagnose idle-in-transaction spikes, PgBouncer saturation, and safely terminate runaway queries.',
      tags: ['database', 'postgres', 'pgbouncer'],
      owner: demoUser._id,
      steps: [
        {
          title: 'Check active vs. idle connections in PgBouncer',
          command: 'psql -h pgbouncer.internal -p 6432 pgbouncer -c "SHOW POOLS;"',
          notes: 'Look for cl_waiting > 0 on the primary pool.',
        },
        {
          title: 'Identify long-running queries blocking locks',
          command:
            "psql -h pg-primary.internal -c \"SELECT pid, now() - query_start AS duration, state, left(query, 80) FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC LIMIT 10;\"",
          notes: 'Capture query text for postmortem before terminating.',
        },
        {
          title: 'Shed non-critical analytics traffic temporarily',
          command: 'kubectl scale deployment/reporting-worker --replicas=0 -n data-prod',
          notes: 'Re-enable once pool utilization stabilizes under 60%.',
        },
      ],
    },
    {
      title: 'Billing Worker Queue Backlog Drain',
      service: 'billing-worker',
      severityLevel: 'SEV-2',
      summary:
        'Procedure for resolving dead-letter queue buildup and webhook retry storms in billing-worker.',
      tags: ['queues', 'webhooks', 'billing'],
      owner: secondUser._id,
      steps: [
        {
          title: 'Measure current queue depth and consumer lag',
          command: 'npm run queues:inspect -- --queue=invoice-events',
          notes: 'Normal depth is <200 messages; alert triggers at 2,500.',
        },
        {
          title: 'Scale worker pool horizontally',
          command: 'kubectl scale deployment/billing-worker --replicas=8 -n billing-prod',
          notes: 'Verify upstream payment gateway rate limits before scaling past 10.',
        },
      ],
    },
    {
      title: 'Edge Proxy TLS Certificate Renewal & Cache Purge',
      service: 'edge-proxy',
      severityLevel: 'SEV-2',
      summary:
        'Validate cert-manager renewal status and purge corrupted CDN edge cache entries.',
      tags: ['tls', 'cdn', 'networking'],
      owner: secondUser._id,
      steps: [
        {
          title: 'Check certificate expiry and ACME challenge events',
          command: 'kubectl describe certificate edge-wildcard-tls -n ingress-prod',
          notes: 'Look for FailedChallenge or DNS propagation delays.',
        },
        {
          title: 'Trigger manual certificate re-issuance',
          command: 'cmctl renew edge-wildcard-tls -n ingress-prod',
          notes: 'Verify updated cert chain with openssl s_client within 2 minutes.',
        },
      ],
    },
  ]);

  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60 * 1000);
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  const seedIncidents = [
    {
      title: 'Elevated 502 error rate on /oauth/token endpoint',
      description:
        'API gateway reports 4.8% HTTP 502 responses on token issuance starting after deploy v2.14.3 in us-east-1. Users experience intermittent login failures.',
      service: 'auth-api',
      environment: 'production',
      severity: 'SEV-1',
      status: 'investigating',
      assigneeName: 'Alex Rivera',
      reporter: demoUser._id,
      runbook: runbooks[0]._id,
      tags: ['oauth', 'us-east-1', 'regression'],
      detectedAt: minsAgo(42),
      timeline: [
        {
          type: 'created',
          message: 'Incident opened from PagerDuty alert: auth-api 5xx > 2% for 5m.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: minsAgo(42),
        },
        {
          type: 'status_change',
          message: 'Status changed from open to investigating — checking recent v2.14.3 rollout.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: minsAgo(36),
        },
        {
          type: 'note',
          message: 'Pod logs show intermittent Redis connection resets during JWKS cache lookup.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: minsAgo(18),
        },
      ],
      actionItems: [
        {
          title: 'Add circuit breaker fallback for Redis JWKS cache reads',
          owner: 'Alex Rivera',
          status: 'open',
        },
        {
          title: 'Add canary error-budget gate to auth-api CI pipeline',
          owner: 'Priya Nair',
          status: 'in_progress',
        },
      ],
    },
    {
      title: 'PgBouncer connection pool saturation during batch sync',
      description:
        'Client wait queue spiked to 180 connections on postgres-primary causing checkout latency p99 to rise from 140ms to 3.4s.',
      service: 'postgres-primary',
      environment: 'production',
      severity: 'SEV-1',
      status: 'mitigated',
      assigneeName: 'Priya Nair',
      reporter: secondUser._id,
      runbook: runbooks[1]._id,
      rootCause:
        'Reporting batch job opened unpooled connections with missing statement_timeout, holding row locks on orders table.',
      tags: ['database', 'latency', 'locks'],
      detectedAt: hoursAgo(3),
      mitigatedAt: hoursAgo(2),
      timeline: [
        {
          type: 'created',
          message: 'Alert triggered: p99 latency > 2000ms on primary DB pool.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(3),
        },
        {
          type: 'mitigation',
          message: 'Scaled reporting-worker to 0 replicas and terminated 6 stuck queries.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(2),
        },
        {
          type: 'status_change',
          message: 'Status changed from investigating to mitigated — p99 latency back to 155ms.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: hoursAgo(2),
        },
      ],
      actionItems: [
        {
          title: 'Route reporting-worker exclusively to read replica',
          owner: 'Priya Nair',
          status: 'in_progress',
        },
        {
          title: 'Enforce 15s statement_timeout on analytics DB role',
          owner: 'Alex Rivera',
          status: 'done',
        },
      ],
    },
    {
      title: 'Invoice webhook delivery queue lag exceeding 5,000 jobs',
      description:
        'Downstream webhook endpoint returned 429 Too Many Requests causing exponential retry backlog in billing-worker.',
      service: 'billing-worker',
      environment: 'production',
      severity: 'SEV-2',
      status: 'open',
      assigneeName: 'Alex Rivera',
      reporter: demoUser._id,
      runbook: runbooks[2]._id,
      tags: ['queues', 'rate-limit'],
      detectedAt: minsAgo(25),
      timeline: [
        {
          type: 'created',
          message: 'Queue depth monitor crossed 5,000 pending invoice webhook events.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: minsAgo(25),
        },
      ],
      actionItems: [],
    },
    {
      title: 'Staging edge-proxy TLS renewal warning (expires in 48h)',
      description:
        'ACME DNS-01 challenge failed twice for *.staging.incidentpulse.dev due to stale TXT record.',
      service: 'edge-proxy',
      environment: 'staging',
      severity: 'SEV-3',
      status: 'resolved',
      assigneeName: 'Priya Nair',
      reporter: secondUser._id,
      runbook: runbooks[3]._id,
      rootCause:
        'Orphaned _acme-challenge TXT record from previous cluster migration blocked automated DNS-01 verification.',
      tags: ['tls', 'staging', 'dns'],
      detectedAt: hoursAgo(18),
      mitigatedAt: hoursAgo(17),
      resolvedAt: hoursAgo(16.5),
      timeline: [
        {
          type: 'created',
          message: 'Cert-manager alert: staging wildcard TLS certificate renewal failed.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(18),
        },
        {
          type: 'mitigation',
          message: 'Removed stale TXT record and ran cmctl renew.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(17),
        },
        {
          type: 'status_change',
          message: 'Status changed from mitigated to resolved — new 90-day cert active.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(16.5),
        },
      ],
      actionItems: [
        {
          title: 'Add automated cleanup script for orphaned ACME DNS records',
          owner: 'Priya Nair',
          status: 'done',
        },
      ],
    },
    {
      title: 'Search indexer memory leak on bulk re-index job',
      description:
        'Memory usage climbs steadily to 92% over 6 hours when processing large document batches in search-indexer.',
      service: 'search-indexer',
      environment: 'production',
      severity: 'SEV-3',
      status: 'resolved',
      assigneeName: 'Alex Rivera',
      reporter: demoUser._id,
      runbook: null,
      rootCause:
        'Unbounded in-memory batch buffer held references to parsed payloads until job completion.',
      tags: ['memory', 'nodejs'],
      detectedAt: hoursAgo(30),
      mitigatedAt: hoursAgo(29),
      resolvedAt: hoursAgo(28),
      timeline: [
        {
          type: 'created',
          message: 'Heap usage alert triggered at 85% RSS on search-indexer-02.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: hoursAgo(30),
        },
        {
          type: 'status_change',
          message: 'Status changed from open to resolved — streaming batch flush deployed.',
          authorName: 'Alex Rivera',
          authorId: demoUser._id,
          createdAt: hoursAgo(28),
        },
      ],
      actionItems: [
        {
          title: 'Add heap snapshot regression test for 50k doc batch',
          owner: 'Alex Rivera',
          status: 'done',
        },
      ],
    },
    {
      title: 'Delayed Slack notification formatting for SEV-4 alerts',
      description:
        'Minor markdown rendering glitch in Slack digest payload for low-severity informational alerts.',
      service: 'notification-hub',
      environment: 'production',
      severity: 'SEV-4',
      status: 'open',
      assigneeName: 'Unassigned',
      reporter: secondUser._id,
      runbook: null,
      tags: ['slack', 'ux'],
      detectedAt: hoursAgo(5),
      timeline: [
        {
          type: 'created',
          message: 'Incident logged from internal engineering feedback channel.',
          authorName: 'Priya Nair',
          authorId: secondUser._id,
          createdAt: hoursAgo(5),
        },
      ],
      actionItems: [],
    },
  ];

  for (const data of seedIncidents) {
    const incidentKey = await getNextIncidentKey();
    await Incident.create({ ...data, incidentKey });
  }

  return {
    usersCount: 2,
    runbooksCount: runbooks.length,
    incidentsCount: seedIncidents.length,
  };
}

export async function seedDatabaseIfEmpty() {
  const existingUsers = await User.countDocuments();
  if (existingUsers === 0) {
    const summary = await seedDatabase({ reset: false });
    console.log(
      `[Seed] Populated initial demo dataset (${summary.incidentsCount} incidents, ${summary.runbooksCount} runbooks).`
    );
  }
}
