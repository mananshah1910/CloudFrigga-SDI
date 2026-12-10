import { z } from 'zod';

const stepSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Step title must be at least 2 characters')
    .max(140, 'Step title cannot exceed 140 characters'),
  command: z.string().trim().max(600).optional().default(''),
  notes: z.string().trim().max(1000).optional().default(''),
});

export const createRunbookSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(140, 'Title cannot exceed 140 characters'),
  service: z
    .string()
    .trim()
    .min(2, 'Service name is required')
    .max(80, 'Service name cannot exceed 80 characters'),
  severityLevel: z.enum(['ALL', 'SEV-1', 'SEV-2', 'SEV-3', 'SEV-4']).optional(),
  summary: z
    .string()
    .trim()
    .min(10, 'Summary must be at least 10 characters')
    .max(1000, 'Summary cannot exceed 1000 characters'),
  steps: z.array(stepSchema).min(1, 'Provide at least one runbook step').max(30),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const updateRunbookSchema = createRunbookSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
