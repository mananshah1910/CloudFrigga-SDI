import { Runbook } from '../models/Runbook.js';
import { Incident } from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listRunbooks = asyncHandler(async (req, res) => {
  const { service, severityLevel, search } = req.query;
  const filter = {};

  if (service && service !== 'all') filter.service = service;
  if (severityLevel && severityLevel !== 'all') filter.severityLevel = severityLevel;

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { summary: regex }, { service: regex }, { tags: regex }];
  }

  const [items, services] = await Promise.all([
    Runbook.find(filter)
      .populate('owner', 'name email role')
      .sort({ updatedAt: -1 })
      .lean(),
    Runbook.distinct('service'),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items,
      services: services.sort(),
    },
  });
});

export const getRunbookById = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findById(req.params.id).populate('owner', 'name email role');
  if (!runbook) {
    throw new AppError('Runbook not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: { runbook },
  });
});

export const createRunbook = asyncHandler(async (req, res) => {
  const runbook = await Runbook.create({
    ...req.body,
    owner: req.user._id,
    lastReviewedAt: new Date(),
  });

  const populated = await Runbook.findById(runbook._id).populate('owner', 'name email role');
  res.status(201).json({
    success: true,
    data: { runbook: populated },
  });
});

export const updateRunbook = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findByIdAndUpdate(
    req.params.id,
    { ...req.body, lastReviewedAt: new Date() },
    { new: true, runValidators: true }
  ).populate('owner', 'name email role');

  if (!runbook) {
    throw new AppError('Runbook not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: { runbook },
  });
});

export const deleteRunbook = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findByIdAndDelete(req.params.id);
  if (!runbook) {
    throw new AppError('Runbook not found.', 404);
  }

  // Unlink deleted runbook and clear its checklist progress from any referencing incidents
  await Incident.updateMany(
    { runbook: req.params.id },
    { $set: { runbook: null, completedRunbookStepIds: [] } }
  );

  res.status(200).json({
    success: true,
    data: { deletedId: req.params.id },
  });
});
