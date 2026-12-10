import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { getNextIncidentKey } from '../models/Counter.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  calculateResolutionMinutes,
  canTransitionStatus,
} from '../utils/incidentWorkflow.js';

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listIncidents = asyncHandler(async (req, res) => {
  const {
    status,
    severity,
    service,
    environment,
    search,
    sortBy = 'createdAt',
    sortOrder = 'desc',
    page = 1,
    limit = 15,
  } = req.query;

  const filter = {};
  if (status && status !== 'all') filter.status = status;
  if (severity && severity !== 'all') filter.severity = severity;
  if (service && service !== 'all') filter.service = service;
  if (environment && environment !== 'all') filter.environment = environment;

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [
      { incidentKey: regex },
      { title: regex },
      { description: regex },
      { service: regex },
      { assigneeName: regex },
    ];
  }

  const allowedSortFields = new Set(['createdAt', 'updatedAt', 'severity', 'status', 'detectedAt']);
  const safeSortField = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const safeSortDir = sortOrder === 'asc' ? 1 : -1;

  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 15));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, services] = await Promise.all([
    Incident.find(filter)
      .populate('reporter', 'name email role')
      .populate('runbook', 'title service severityLevel')
      .sort({ [safeSortField]: safeSortDir })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Incident.countDocuments(filter),
    Incident.distinct('service'),
  ]);

  res.status(200).json({
    success: true,
    data: {
      items,
      services: services.sort(),
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    },
  });
});

export const getIncidentMetrics = asyncHandler(async (_req, res) => {
  const incidents = await Incident.find()
    .select('incidentKey title service severity status detectedAt resolvedAt actionItems timeline updatedAt')
    .sort({ updatedAt: -1 })
    .lean();

  const byStatus = { open: 0, investigating: 0, mitigated: 0, resolved: 0 };
  const bySeverity = { 'SEV-1': 0, 'SEV-2': 0, 'SEV-3': 0, 'SEV-4': 0 };
  const serviceMap = new Map();

  let activeCount = 0;
  let activeSev1Count = 0;
  let pendingActionItems = 0;
  const resolutionDurations = [];

  for (const inc of incidents) {
    if (byStatus[inc.status] !== undefined) byStatus[inc.status] += 1;
    if (bySeverity[inc.severity] !== undefined) bySeverity[inc.severity] += 1;

    serviceMap.set(inc.service, (serviceMap.get(inc.service) || 0) + 1);

    if (inc.status !== 'resolved') {
      activeCount += 1;
      if (inc.severity === 'SEV-1') activeSev1Count += 1;
    }

    if (inc.status === 'resolved' && inc.resolvedAt) {
      const mins = calculateResolutionMinutes(inc.detectedAt, inc.resolvedAt);
      if (mins !== null) resolutionDurations.push(mins);
    }

    for (const item of inc.actionItems || []) {
      if (item.status !== 'done') pendingActionItems += 1;
    }
  }

  const avgMttrMinutes =
    resolutionDurations.length > 0
      ? Math.round(resolutionDurations.reduce((a, b) => a + b, 0) / resolutionDurations.length)
      : null;

  const topServices = Array.from(serviceMap.entries())
    .map(([service, count]) => ({ service, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const recentActivity = incidents
    .flatMap((inc) =>
      (inc.timeline || []).map((entry) => ({
        incidentId: inc._id,
        incidentKey: inc.incidentKey,
        incidentTitle: inc.title,
        severity: inc.severity,
        type: entry.type,
        message: entry.message,
        authorName: entry.authorName,
        createdAt: entry.createdAt,
      }))
    )
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 8);

  const activeIncidents = incidents
    .filter((inc) => inc.status !== 'resolved')
    .sort((a, b) => a.severity.localeCompare(b.severity))
    .slice(0, 6);

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalIncidents: incidents.length,
        activeCount,
        activeSev1Count,
        resolvedCount: byStatus.resolved,
        avgMttrMinutes,
        pendingActionItems,
      },
      byStatus,
      bySeverity,
      topServices,
      activeIncidents,
      recentActivity,
    },
  });
});

export const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id)
    .populate('reporter', 'name email role')
    .populate('runbook');

  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: {
      incident,
      resolutionMinutes: calculateResolutionMinutes(incident.detectedAt, incident.resolvedAt),
    },
  });
});

export const createIncident = asyncHandler(async (req, res) => {
  const payload = { ...req.body };

  if (payload.runbook === '') {
    payload.runbook = null;
  }
  if (payload.runbook) {
    const runbookExists = await Runbook.exists({ _id: payload.runbook });
    if (!runbookExists) {
      throw new AppError('Linked runbook not found.', 400);
    }
  }

  const incidentKey = await getNextIncidentKey();

  const incident = await Incident.create({
    ...payload,
    incidentKey,
    reporter: req.user._id,
    assigneeName: payload.assigneeName?.trim() || req.user.name,
    timeline: [
      {
        type: 'created',
        message: `Incident ${incidentKey} opened for ${payload.service} (${payload.severity || 'SEV-3'}).`,
        authorName: req.user.name,
        authorId: req.user._id,
      },
    ],
  });

  const populated = await Incident.findById(incident._id)
    .populate('reporter', 'name email role')
    .populate('runbook', 'title service severityLevel');

  res.status(201).json({
    success: true,
    data: { incident: populated },
  });
});

export const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const { statusNote, ...updates } = req.body;

  if (updates.runbook === '') {
    updates.runbook = null;
  }
  if (updates.runbook) {
    const runbookExists = await Runbook.exists({ _id: updates.runbook });
    if (!runbookExists) {
      throw new AppError('Linked runbook not found.', 400);
    }
  }
  if (
    updates.runbook !== undefined &&
    String(updates.runbook || '') !== String(incident.runbook || '')
  ) {
    incident.completedRunbookStepIds = [];
  }

  const previousStatus = incident.status;
  if (updates.status && updates.status !== previousStatus) {
    if (!canTransitionStatus(previousStatus, updates.status)) {
      throw new AppError(
        `Cannot transition incident status from "${previousStatus}" directly to "${updates.status}".`,
        400
      );
    }

    const now = new Date();
    if (updates.status === 'mitigated' && !incident.mitigatedAt) {
      incident.mitigatedAt = now;
    }
    if (updates.status === 'resolved') {
      if (!incident.mitigatedAt) incident.mitigatedAt = now;
      incident.resolvedAt = now;
    }
    if (updates.status === 'investigating' && previousStatus === 'resolved') {
      incident.resolvedAt = null;
    }
    if (updates.status === 'investigating' && previousStatus === 'mitigated') {
      incident.mitigatedAt = null;
    }

    const noteSuffix = statusNote ? ` — ${statusNote}` : '';
    incident.timeline.push({
      type: 'status_change',
      message: `Status changed from ${previousStatus} to ${updates.status}${noteSuffix}`,
      authorName: req.user.name,
      authorId: req.user._id,
    });
  }

  if (
    updates.rootCause !== undefined &&
    updates.rootCause !== incident.rootCause &&
    updates.rootCause.trim().length > 0
  ) {
    incident.timeline.push({
      type: 'root_cause',
      message: `Root cause analysis updated.`,
      authorName: req.user.name,
      authorId: req.user._id,
    });
  }

  Object.assign(incident, updates);
  await incident.save();

  const populated = await Incident.findById(incident._id)
    .populate('reporter', 'name email role')
    .populate('runbook');

  res.status(200).json({
    success: true,
    data: {
      incident: populated,
      resolutionMinutes: calculateResolutionMinutes(populated.detectedAt, populated.resolvedAt),
    },
  });
});

export const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findByIdAndDelete(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  res.status(200).json({
    success: true,
    data: { deletedId: req.params.id },
  });
});

export const addTimelineEntry = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  incident.timeline.push({
    type: req.body.type,
    message: req.body.message,
    authorName: req.user.name,
    authorId: req.user._id,
  });

  await incident.save();

  const createdEntry = incident.timeline[incident.timeline.length - 1];
  res.status(201).json({
    success: true,
    data: { entry: createdEntry, timeline: incident.timeline },
  });
});

export const addActionItem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  incident.actionItems.push({
    title: req.body.title,
    owner: req.body.owner?.trim() || req.user.name,
    status: req.body.status || 'open',
    dueDate: req.body.dueDate ? new Date(req.body.dueDate) : null,
  });

  await incident.save();

  const created = incident.actionItems[incident.actionItems.length - 1];
  res.status(201).json({
    success: true,
    data: { actionItem: created, actionItems: incident.actionItems },
  });
});

export const updateActionItem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const item = incident.actionItems.id(req.params.itemId);
  if (!item) {
    throw new AppError('Action item not found.', 404);
  }

  if (req.body.title !== undefined) item.title = req.body.title;
  if (req.body.owner !== undefined) item.owner = req.body.owner;
  if (req.body.status !== undefined) item.status = req.body.status;
  if (req.body.dueDate !== undefined) {
    item.dueDate = req.body.dueDate ? new Date(req.body.dueDate) : null;
  }

  await incident.save();

  res.status(200).json({
    success: true,
    data: { actionItem: item, actionItems: incident.actionItems },
  });
});

export const deleteActionItem = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const item = incident.actionItems.id(req.params.itemId);
  if (!item) {
    throw new AppError('Action item not found.', 404);
  }

  item.deleteOne();
  await incident.save();

  res.status(200).json({
    success: true,
    data: { deletedItemId: req.params.itemId, actionItems: incident.actionItems },
  });
});

export const toggleRunbookStep = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate('runbook');
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }
  if (!incident.runbook) {
    throw new AppError('No runbook is linked to this incident.', 400);
  }

  const { stepId } = req.params;
  const stepExists = (incident.runbook.steps || []).some(
    (s) => s._id.toString() === stepId
  );
  if (!stepExists) {
    throw new AppError('Runbook step not found on linked runbook.', 404);
  }

  const current = new Set(incident.completedRunbookStepIds || []);
  let completed;
  if (current.has(stepId)) {
    current.delete(stepId);
    completed = false;
  } else {
    current.add(stepId);
    completed = true;
  }

  incident.completedRunbookStepIds = Array.from(current);
  await incident.save();

  res.status(200).json({
    success: true,
    data: {
      stepId,
      completed,
      completedRunbookStepIds: incident.completedRunbookStepIds,
    },
  });
});
