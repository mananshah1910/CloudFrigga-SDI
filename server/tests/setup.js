import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';

let mongoServer;

export async function connectTestDB() {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
}

export async function clearTestDB() {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
}

export async function closeTestDB() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = null;
  }
}

export async function registerTestUser(
  app,
  overrides = {}
) {
  const payload = {
    name: 'Test Engineer',
    email: `eng-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@incidentpulse.dev`,
    password: 'Password123!',
    ...overrides,
  };
  const res = await request(app).post('/api/v1/auth/register').send(payload);
  return {
    token: res.body.data.token,
    user: res.body.data.user,
    credentials: payload,
  };
}

export { createApp };
