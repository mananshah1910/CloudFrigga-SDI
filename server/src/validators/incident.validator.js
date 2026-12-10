import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/incidentWorkflow.js';

const objectIdRegex = /^[a-fA-F0-9]{24}$/;

export const createIncidentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(160, 'Title cannot exceed 160 characters'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(3000, 'Description cannot exceed 3000 characters'),
  service: z
    .string()
    .trim()
    .min(2, 'Affected service is required')
    .max(80, 'Service name cannot exceed 80 characters'),
  environment: z.enum(['production', 'staging', 'development']).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  assigneeName: z.string().trim().max(80).optional(),
  runbook: z
    .string()
    .regex(objectIdRegex, 'Invalid runbook ID')
    .nullable()
    .optional()
    .or(z.literal('')),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(160).optional(),
    description: z.string().trim().min(10).max(3000).optional(),
    service: z.string().trim().min(2).max(80).optional(),
    environment: z.enum(['production', 'staging', 'development']).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    status: z.enum(INCIDENT_STATUSES).optional(),
    assigneeName: z.string().trim().max(80).optional(),
    runbook: z
      .string()
      .regex(objectIdRegex, 'Invalid runbook ID')
      .nullable()
      .optional()
      .or(z.literal('')),
    rootCause: z.string().trim().max(3000).optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
    statusNote: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const addTimelineSchema = z.object({
  type: z.enum(['note', 'mitigation', 'root_cause']).default('note'),
  message: z
    .string()
    .trim()
    .min(3, 'Timeline update must be at least 3 characters')
    .max(1000, 'Timeline update cannot exceed 1000 characters'),
});

export const createActionItemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Action item title must be at least 3 characters')
    .max(200, 'Action item title cannot exceed 200 characters'),
  owner: z.string().trim().max(80).optional(),
  status: z.enum(['open', 'in_progress', 'done']).optional(),
  dueDate: z.string().datetime().nullable().optional().or(z.literal('')),
});

export const updateActionItemSchema = z.object({
  title: z.string().trim().min(3).max(200).optional(),
  owner: z.string().trim().max(80).optional(),
  status: z.enum(['open', 'in_progress', 'done']).optional(),
  dueDate: z.string().datetime().nullable().optional().or(z.literal('')),
});
