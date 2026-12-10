import { Router } from 'express';
import {
  createRunbook,
  deleteRunbook,
  getRunbookById,
  listRunbooks,
  updateRunbook,
} from '../controllers/runbook.controller.js';
import { protect } from '../middleware/auth.middleware.js';
import { validateBody } from '../middleware/validate.middleware.js';
import { createRunbookSchema, updateRunbookSchema } from '../validators/runbook.validator.js';

const router = Router();

router.use(protect);

router.get('/', listRunbooks);
router.post('/', validateBody(createRunbookSchema), createRunbook);
router.get('/:id', getRunbookById);
router.patch('/:id', validateBody(updateRunbookSchema), updateRunbook);
router.delete('/:id', deleteRunbook);

export default router;
