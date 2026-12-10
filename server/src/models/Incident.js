import mongoose from 'mongoose';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/incidentWorkflow.js';

const timelineEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['created', 'status_change', 'note', 'mitigation', 'root_cause'],
      default: 'note',
    },
    message: {
      type: String,
      required: [true, 'Timeline message is required'],
      trim: true,
      maxlength: 1000,
    },
    authorName: {
      type: String,
      required: true,
      trim: true,
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const actionItemSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Action item title is required'],
      trim: true,
      maxlength: 200,
    },
    owner: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Unassigned',
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'done'],
      default: 'open',
    },
    dueDate: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: 4,
      maxlength: 160,
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      maxlength: 3000,
    },
    service: {
      type: String,
      required: [true, 'Affected service is required'],
      trim: true,
      maxlength: 80,
      index: true,
    },
    environment: {
      type: String,
      enum: ['production', 'staging', 'development'],
      default: 'production',
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'SEV-3',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'open',
      index: true,
    },
    assigneeName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Unassigned',
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    runbook: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Runbook',
      default: null,
    },
    completedRunbookStepIds: {
      type: [String],
      default: [],
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    detectedAt: {
      type: Date,
      default: Date.now,
    },
    mitigatedAt: {
      type: Date,
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ title: 'text', description: 'text', service: 'text', incidentKey: 'text' });

export const Incident = mongoose.model('Incident', incidentSchema);
