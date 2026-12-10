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

describe('Runbooks API', () => {
  beforeAll(async () => {
    await connectTestDB();
  });

  afterEach(async () => {
    await clearTestDB();
  });

  afterAll(async () => {
    await closeTestDB();
  });

  it('creates, updates, links to incident, and unlinks on delete', async () => {
    const { token } = await registerTestUser(app);

    // Validation requires at least 1 step
    const invalidRes = await request(app)
      .post('/api/v1/runbooks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Empty Runbook',
        service: 'auth-api',
        summary: 'Should fail validation because steps array is empty.',
        steps: [],
      });
    expect(invalidRes.status).toBe(400);

    // Create valid runbook
    const createRes = await request(app)
      .post('/api/v1/runbooks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Redis Failover Playbook',
        service: 'auth-api',
        severityLevel: 'SEV-1',
        summary: 'Steps to promote read replica when primary Redis node becomes unreachable.',
        steps: [
          {
            title: 'Check Sentinel quorum',
            command: 'redis-cli -p 26379 SENTINEL masters',
            notes: 'Confirm at least 2 sentinels agree on quorum.',
          },
        ],
        tags: ['redis', 'failover'],
      });
    expect(createRes.status).toBe(201);
    const runbookId = createRes.body.data.runbook._id;

    // Link runbook to an incident
    const incRes = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Redis primary unreachable in us-east-1',
        description: 'Session reads failing across auth-api replicas due to Redis timeout.',
        service: 'auth-api',
        severity: 'SEV-1',
        runbook: runbookId,
      });
    expect(incRes.status).toBe(201);
    const incId = incRes.body.data.incident._id;
    expect(incRes.body.data.incident.runbook._id).toBe(runbookId);

    // Delete runbook -> should unlink from incident
    const delRes = await request(app)
      .delete(`/api/v1/runbooks/${runbookId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const fetchInc = await request(app)
      .get(`/api/v1/incidents/${incId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(fetchInc.status).toBe(200);
    expect(fetchInc.body.data.incident.runbook).toBeNull();
  });

  it('updates runbook steps and returns 404 for unknown ID', async () => {
    const { token } = await registerTestUser(app);

    // Create runbook with initial steps
    const createRes = await request(app)
      .post('/api/v1/runbooks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Update Test Runbook',
        service: 'auth-api',
        severityLevel: 'SEV-2',
        summary: 'Test runbook for step update',
        steps: [
          {
            title: 'Initial Step',
            command: 'echo init',
            notes: '',
          },
        ],
        tags: [],
      });
    expect(createRes.status).toBe(201);
    const runbookId = createRes.body.data.runbook._id;

    // Update steps
    const updatedSteps = [
      {
        title: 'Initial Step',
        command: 'echo init',
        notes: '',
      },
      {
        title: 'New Step',
        command: 'echo new',
        notes: '',
      },
    ];
    const updateRes = await request(app)
      .patch(`/api/v1/runbooks/${runbookId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ steps: updatedSteps });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.runbook.steps).toHaveLength(updatedSteps.length);
    expect(updateRes.body.data.runbook.steps[1].title).toBe('New Step');

    // Verify via GET
    const getRes = await request(app)
      .get(`/api/v1/runbooks/${runbookId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.runbook.steps).toHaveLength(updatedSteps.length);

    // 404 for unknown ID (must include a valid non-empty update body to pass Zod validation)
    const unknownId = '000000000000000000000000';
    const unknownRes = await request(app)
      .patch(`/api/v1/runbooks/${unknownId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ steps: updatedSteps });
    expect(unknownRes.status).toBe(404);
  });
});