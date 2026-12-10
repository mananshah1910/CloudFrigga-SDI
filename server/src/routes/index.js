import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes.js';
import incidentRoutes from './incident.routes.js';
import runbookRoutes from './runbook.routes.js';

const router = Router();

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

router.get('/health', (_req, res) => {
  const dbState = DB_STATES[mongoose.connection.readyState] || 'unknown';
  res.status(200).json({
    success: true,
    data: {
      service: 'incidentpulse-api',
      status: 'ok',
      database: dbState,
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/incidents', incidentRoutes);
router.use('/runbooks', runbookRoutes);

export default router;
