import mongoose from 'mongoose';

const runbookStepSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Step title is required'],
      trim: true,
      maxlength: 140,
    },
    command: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
  },
  { _id: true }
);

const runbookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Runbook title is required'],
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    service: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      maxlength: 80,
      index: true,
    },
    severityLevel: {
      type: String,
      enum: ['ALL', 'SEV-1', 'SEV-2', 'SEV-3', 'SEV-4'],
      default: 'ALL',
    },
    summary: {
      type: String,
      required: [true, 'Summary is required'],
      trim: true,
      maxlength: 1000,
    },
    steps: {
      type: [runbookStepSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'A runbook must have at least one diagnostic or mitigation step',
      },
    },
    tags: {
      type: [String],
      default: [],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastReviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

runbookSchema.index({ title: 'text', summary: 'text', service: 'text', tags: 'text' });

export const Runbook = mongoose.model('Runbook', runbookSchema);
