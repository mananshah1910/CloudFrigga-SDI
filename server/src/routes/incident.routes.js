import { Router } from 'express';
import {
  addActionItem,
  addTimelineEntry,
  createIncident,
  deleteActionItem,
  deleteIncident,
  getIncidentById,
  getIncidentMetrics,
  listIncidents,
  toggleRunbookStep,
  updateActionItem,
  updateIncident,
} from '../controllers/incident.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import {
  addTimelineSchema,
  createActionItemSchema,
  createIncidentSchema,
  updateActionItemSchema,
  updateIncidentSchema,
} from '../validators/incident.validator.js';

const router = Router();

router.use(protect);

router.get('/metrics', getIncidentMetrics);
router.get('/', listIncidents);
router.post('/', validateBody(createIncidentSchema), createIncident);
router.get('/:id', getIncidentById);
router.patch('/:id', validateBody(updateIncidentSchema), updateIncident);
router.delete('/:id', deleteIncident);

router.post('/:id/timeline', validateBody(addTimelineSchema), addTimelineEntry);

router.post('/:id/action-items', validateBody(createActionItemSchema), addActionItem);
router.patch('/:id/action-items/:itemId', validateBody(updateActionItemSchema), updateActionItem);
router.delete('/:id/action-items/:itemId', deleteActionItem);

router.patch('/:id/runbook-steps/:stepId', toggleRunbookStep);

export default router;
