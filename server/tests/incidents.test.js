import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import {
  clearTestDB,
  closeTestDB,
  connectTestDB,
  createApp,
  registerTestUser,
} from './setup.js';

const app = createApp();

describe('Incidents API', () => {
  let token;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  async function authSetup() {
    const auth = await registerTestUser(app);
    token = auth.token;
    return auth;
  }

  it('creates, lists, filters, updates status lifecycle, and computes metrics', async () => {
    await authSetup();

    const createRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'API gateway elevated 503 latency',
        description: 'Regional ingress reporting 503 timeouts for 6% of requests in us-west-2.',
        service: 'edge-proxy',
        environment: 'production',
        severity: 'SEV-1',
        tags: ['ingress', 'us-west-2'],
      });

    expect(createRes.status).toBe(201);
    const inc = createRes.body.data.incident;
    expect(inc.incidentKey).toBe('INC-1001');
    expect(inc.status).toBe('open');
    expect(inc.timeline).toHaveLength(1);

    // Filter by severity & search
    const listRes = await request(app)
      .get('/api/v1/incidents?severity=SEV-1&search=gateway')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items).toHaveLength(1);

    // Transition open -> investigating -> resolved
    const invRes = await request(app)
      .patch(`/api/v1/incidents/${inc._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'investigating', statusNote: 'Checking ingress pods' });
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.incident.status).toBe('investigating');
    expect(invRes.body.data.incident.timeline).toHaveLength(2);

    const resolveRes = await request(app)
      .patch(`/api/v1/incidents/${inc._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        status: 'resolved',
        rootCause: 'Upstream DNS resolver cache expired during failover.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.incident.resolvedAt).toBeTruthy();
    expect(resolveRes.body.data.resolutionMinutes).toBeTypeOf('number');

    // Invalid transition: resolved -> open must fail with 400
    const badTransition = await request(app)
      .patch(`/api/v1/incidents/${inc._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'open' });
    expect(badTransition.status).toBe(400);

    // Metrics reflect resolved incident
    const metricsRes = await request(app)
      .get('/api/v1/incidents/metrics')
      .set('Authorization', `Bearer ${token}`);
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.data.summary.totalIncidents).toBe(1);
    expect(metricsRes.body.data.summary.resolvedCount).toBe(1);
    expect(metricsRes.body.data.summary.activeCount).toBe(0);
  });

  it('supports timeline updates and postmortem action item CRUD', async () => {
    await authSetup();

    const createRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Worker memory growth on batch import',
        description: 'Heap crosses 90% on worker pod after 30 minutes of batch imports.',
        service: 'billing-worker',
        severity: 'SEV-2',
      });
    const incId = createRes.body.data.incident._id;

    // Add timeline entry
    const tlRes = await request(app)
      .post(`/api/v1/incidents/${incId}/timeline`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'mitigation',
        message: 'Restarted worker pool and capped batch concurrency to 5.',
      });
    expect(tlRes.status).toBe(201);
    expect(tlRes.body.data.timeline).toHaveLength(2);

    // Add action item
    const addItemRes = await request(app)
      .post(`/api/v1/incidents/${incId}/action-items`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Add heap memory alert at 75% threshold',
        owner: 'Alex Rivera',
      });
    expect(addItemRes.status).toBe(201);
    const itemId = addItemRes.body.data.actionItem._id;

    // Update action item status
    const patchItemRes = await request(app)
      .patch(`/api/v1/incidents/${incId}/action-items/${itemId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'done' });
    expect(patchItemRes.status).toBe(200);
    expect(patchItemRes.body.data.actionItem.status).toBe('done');

    // Delete action item
    const delItemRes = await request(app)
      .delete(`/api/v1/incidents/${incId}/action-items/${itemId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delItemRes.status).toBe(200);
    expect(delItemRes.body.data.actionItems).toHaveLength(0);
  });

  it('returns 400 for malformed IDs and 404 for unknown incidents', async () => {
    await authSetup();

    const invalidId = await request(app)
      .get('/api/v1/incidents/not-a-valid-object-id')
      .set('Authorization', `Bearer ${token}`);
    expect(invalidId.status).toBe(400);

    const missingId = await request(app)
      .get('/api/v1/incidents/507f1f77bcf86cd799439011')
      .set('Authorization', `Bearer ${token}`);
    expect(missingId.status).toBe(404);
  });

  it('persists runbook step toggle state and handles search regex, bad runbook refs, and pagination', async () => {
    await authSetup();

    // Creating incident with a non-existent runbook ObjectId returns 400
    const badRunbookRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Bad runbook reference test',
        description: 'Testing that referencing a missing runbook returns HTTP 400.',
        service: 'auth-api',
        runbook: '507f1f77bcf86cd799439011',
      });
    expect(badRunbookRes.status).toBe(400);

    // Create a runbook and attach it to an incident
    const rbRes = await request(app)
      .post('/api/v1/runbooks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Edge Proxy Playbook',
        service: 'edge-proxy',
        summary: 'Standard triage playbook for edge-proxy incidents.',
        steps: [
          { title: 'Check ingress pods', command: 'kubectl get pods -n ingress' },
          { title: 'Inspect error logs', command: 'kubectl logs -l app=edge-proxy' },
        ],
      });
    const runbook = rbRes.body.data.runbook;
    const stepId = runbook.steps[0]._id;

    const incRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: '[prod] Edge proxy timeout spike',
        description: 'Clients in [prod] observe gateway timeouts on edge-proxy.',
        service: 'edge-proxy',
        runbook: runbook._id,
      });
    const incId = incRes.body.data.incident._id;

    // Toggle runbook step on -> persisted
    const toggleOn = await request(app)
      .patch(`/api/v1/incidents/${incId}/runbook-steps/${stepId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(toggleOn.status).toBe(200);
    expect(toggleOn.body.data.completed).toBe(true);
    expect(toggleOn.body.data.completedRunbookStepIds).toContain(stepId);

    // Toggle runbook step off -> persisted
    const toggleOff = await request(app)
      .patch(`/api/v1/incidents/${incId}/runbook-steps/${stepId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(toggleOff.status).toBe(200);
    expect(toggleOff.body.data.completed).toBe(false);
    expect(toggleOff.body.data.completedRunbookStepIds).toHaveLength(0);

    // Create two more incidents to test pagination and regex-special search
    for (let i = 0; i < 2; i += 1) {
      await request(app)
        .post('/api/v1/incidents')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: `Pagination test incident ${i + 1}`,
          description: 'Additional incident to verify page slicing and totalPages.',
          service: 'billing-worker',
        });
    }

    // Regex-special characters like "[prod]" must not crash search
    const regexSearch = await request(app)
      .get('/api/v1/incidents?search=[prod]')
      .set('Authorization', `Bearer ${token}`);
    expect(regexSearch.status).toBe(200);
    expect(regexSearch.body.data.items).toHaveLength(1);
    expect(regexSearch.body.data.items[0]._id).toBe(incId);

    // Pagination page=1&limit=2 returns 2 items and totalPages=2 across 3 total incidents
    const page1 = await request(app)
      .get('/api/v1/incidents?page=1&limit=2')
      .set('Authorization', `Bearer ${token}`);
    expect(page1.status).toBe(200);
    expect(page1.body.data.items).toHaveLength(2);
    expect(page1.body.data.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
    });
  });
});
