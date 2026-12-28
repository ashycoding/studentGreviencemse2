const mongoose = require('mongoose');
const Grievance = require('../models/Grievance');
const Comment = require('../models/Comment');
const Category = require('../models/Category');
const Department = require('../models/Department');
const User = require('../models/User');
const AppError = require('../utils/AppError');
const generateTrackingId = require('../utils/trackingId');
const escapeRegex = require('../utils/escapeRegex');
const { getConfig } = require('../config/env');
const {
  ROLES,
  GRIEVANCE_STATUS,
  STUDENT_EDITABLE_STATUSES,
  REOPENABLE_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  PRIORITIES,
  PRIORITY_WEIGHT,
  ACTIVITY_ACTIONS,
} = require('../config/constants');

const GRIEVANCE_POPULATE = [
  { path: 'user', select: 'name email studentId role' },
  { path: 'department', select: 'name code' },
  { path: 'assignedTo', select: 'name email role department' },
  { path: 'resolvedBy', select: 'name email role' },
];

const getDepartmentId = (user) => {
  if (!user.department) return null;
  return user.department._id ? user.department._id.toString() : user.department.toString();
};

const getOwnerId = (grievance) => {
  if (!grievance.user) return null;
  return grievance.user._id ? grievance.user._id.toString() : grievance.user.toString();
};

const getGrievanceDeptId = (grievance) => {
  if (!grievance.department) return null;
  return grievance.department._id ? grievance.department._id.toString() : grievance.department.toString();
};

const getAssignedId = (grievance) => {
  if (!grievance.assignedTo) return null;
  return grievance.assignedTo._id ? grievance.assignedTo._id.toString() : grievance.assignedTo.toString();
};

const canAccessGrievance = (grievance, user) => {
  if (user.role === ROLES.ADMIN) return true;
  if (user.role === ROLES.STUDENT) {
    return getOwnerId(grievance) === user._id.toString();
  }
  if (user.role === ROLES.DEPARTMENT_OFFICER) {
    const userId = user._id.toString();
    const userDeptId = getDepartmentId(user);
    const grievanceDeptId = getGrievanceDeptId(grievance);
    const assignedId = getAssignedId(grievance);
    if (assignedId && assignedId === userId) return true;
    if (userDeptId && grievanceDeptId && userDeptId === grievanceDeptId) return true;
    return false;
  }
  return false;
};

const buildScopeFilter = (user) => {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.STUDENT) return { user: user._id };
  if (user.role === ROLES.DEPARTMENT_OFFICER) {
    const userDeptId = getDepartmentId(user);
    const orClauses = [{ assignedTo: user._id }];
    if (userDeptId) {
      orClauses.push({ department: new mongoose.Types.ObjectId(userDeptId) });
    }
    return { $or: orClauses };
  }
  return { _id: null };
};

const findAndAuthorizeGrievance = async (grievanceId, user, { populate = false } = {}) => {
  let query = Grievance.findById(grievanceId);
  if (populate) {
    query = query.populate(GRIEVANCE_POPULATE).populate('activityHistory.performedBy', 'name email role');
  }
  const grievance = await query;
  if (!grievance) {
    throw new AppError('Grievance not found', 404, 'GRIEVANCE_NOT_FOUND');
  }
  if (!canAccessGrievance(grievance, user)) {
    throw new AppError('You are not authorized to access this grievance', 403, 'FORBIDDEN');
  }
  return grievance;
};

const resolveCategoryAndDepartment = async (categoryName) => {
  const categoryDoc = await Category.findOne({
    name: { $regex: `^${escapeRegex(categoryName)}$`, $options: 'i' },
  }).lean();

  if (categoryDoc && !categoryDoc.isActive) {
    throw new AppError(`Category "${categoryDoc.name}" is currently inactive`, 400, 'INACTIVE_CATEGORY');
  }

  // If categories exist in DB, enforce selection from active categories
  if (!categoryDoc) {
    const totalCategories = await Category.countDocuments({ isActive: true });
    if (totalCategories > 0) {
      throw new AppError(
        `Invalid category "${categoryName}". Please select an active category.`,
        400,
        'INVALID_CATEGORY'
      );
    }
  }

  return {
    name: categoryDoc ? categoryDoc.name : categoryName,
    categoryRef: categoryDoc ? categoryDoc._id : null,
    defaultDepartment: categoryDoc ? categoryDoc.defaultDepartment : null,
  };
};

const createGrievance = async (payload, user) => {
  const categoryInfo = await resolveCategoryAndDepartment(payload.category);
  const trackingId = await generateTrackingId();
  const priority = payload.priority || PRIORITIES.MEDIUM;

  const grievance = await Grievance.create({
    trackingId,
    title: payload.title,
    description: payload.description,
    category: categoryInfo.name,
    categoryRef: categoryInfo.categoryRef,
    priority,
    priorityRank: PRIORITY_WEIGHT[priority] || 2,
    status: GRIEVANCE_STATUS.SUBMITTED,
    user: user._id,
    department: categoryInfo.defaultDepartment || null,
    activityHistory: [
      {
        action: ACTIVITY_ACTIONS.CREATED,
        fromStatus: null,
        toStatus: GRIEVANCE_STATUS.SUBMITTED,
        note: `Grievance submitted under ${categoryInfo.name} (${priority} priority)`,
        performedBy: user._id,
        performedByRole: user.role,
      },
    ],
  });

  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const listGrievances = async (query, user) => {
  const scopeFilter = buildScopeFilter(user);
  const andConditions = [];

  if (Object.keys(scopeFilter).length > 0) {
    andConditions.push(scopeFilter);
  }

  if (query.status) {
    andConditions.push({ status: query.status });
  }
  if (query.category) {
    andConditions.push({
      category: { $regex: `^${escapeRegex(query.category)}$`, $options: 'i' },
    });
  }
  if (query.priority) {
    andConditions.push({ priority: query.priority });
  }
  if (query.department) {
    andConditions.push({ department: new mongoose.Types.ObjectId(query.department) });
  }
  if (query.assignedTo) {
    if (query.assignedTo === 'me') {
      andConditions.push({ assignedTo: user._id });
    } else if (query.assignedTo === 'unassigned') {
      andConditions.push({ assignedTo: null });
    } else {
      andConditions.push({ assignedTo: new mongoose.Types.ObjectId(query.assignedTo) });
    }
  }
  if (query.search) {
    const safeRegex = new RegExp(escapeRegex(query.search), 'i');
    andConditions.push({
      $or: [
        { trackingId: safeRegex },
        { title: safeRegex },
        { description: safeRegex },
      ],
    });
  }

  const filter = andConditions.length > 0 ? { $and: andConditions } : {};
  const sortDirection = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [query.sortBy]: sortDirection };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Grievance.find(filter)
      .select('-activityHistory')
      .populate(GRIEVANCE_POPULATE)
      .sort(sort)
      .skip(skip)
      .limit(query.limit)
      .lean(),
    Grievance.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / query.limit) || 1;

  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
};

const getGrievanceById = async (grievanceId, user) => {
  return findAndAuthorizeGrievance(grievanceId, user, { populate: true });
};

const updateGrievanceDetails = async (grievanceId, updates, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);

  if (user.role === ROLES.STUDENT) {
    if (!STUDENT_EDITABLE_STATUSES.includes(grievance.status)) {
      throw new AppError(
        `Grievances in "${grievance.status}" status cannot be edited by students`,
        400,
        'GRIEVANCE_LOCKED'
      );
    }
  } else if (user.role === ROLES.DEPARTMENT_OFFICER) {
    throw new AppError(
      'Department officers cannot edit student grievance descriptions. Use status, priority, or comments instead.',
      403,
      'FORBIDDEN'
    );
  }

  const changedFields = [];
  if (updates.title !== undefined && updates.title !== grievance.title) {
    grievance.title = updates.title;
    changedFields.push('title');
  }
  if (updates.description !== undefined && updates.description !== grievance.description) {
    grievance.description = updates.description;
    changedFields.push('description');
  }
  if (updates.category !== undefined && updates.category !== grievance.category) {
    const categoryInfo = await resolveCategoryAndDepartment(updates.category);
    grievance.category = categoryInfo.name;
    grievance.categoryRef = categoryInfo.categoryRef;
    if (!grievance.assignedTo && categoryInfo.defaultDepartment) {
      grievance.department = categoryInfo.defaultDepartment;
    }
    changedFields.push('category');
  }

  if (changedFields.length > 0) {
    grievance.activityHistory.push({
      action: ACTIVITY_ACTIONS.UPDATED,
      fromStatus: grievance.status,
      toStatus: grievance.status,
      note: `Updated fields: ${changedFields.join(', ')}`,
      performedBy: user._id,
      performedByRole: user.role,
    });
    await grievance.save();
  }

  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const assignGrievance = async (grievanceId, { departmentId, assignedTo, note }, adminUser) => {
  const grievance = await Grievance.findById(grievanceId);
  if (!grievance) {
    throw new AppError('Grievance not found', 404, 'GRIEVANCE_NOT_FOUND');
  }

  if ([GRIEVANCE_STATUS.RESOLVED, GRIEVANCE_STATUS.REJECTED].includes(grievance.status)) {
    throw new AppError(
      `Cannot assign a grievance in "${grievance.status}" status`,
      400,
      'INVALID_STATUS_FOR_ASSIGNMENT'
    );
  }

  let resolvedDept = null;
  if (departmentId) {
    resolvedDept = await Department.findOne({ _id: departmentId, isActive: true });
    if (!resolvedDept) {
      throw new AppError('Active department not found', 404, 'DEPARTMENT_NOT_FOUND');
    }
    grievance.department = resolvedDept._id;
  }

  let resolvedOfficer = null;
  if (assignedTo === null) {
    grievance.assignedTo = null;
  } else if (assignedTo !== undefined) {
    resolvedOfficer = await User.findById(assignedTo);
    if (!resolvedOfficer || !resolvedOfficer.isActive) {
      throw new AppError('Active officer user not found', 404, 'OFFICER_NOT_FOUND');
    }
    if (![ROLES.DEPARTMENT_OFFICER, ROLES.ADMIN].includes(resolvedOfficer.role)) {
      throw new AppError(
        'Grievances can only be assigned to department officers or admins',
        400,
        'INVALID_ASSIGNEE_ROLE'
      );
    }

    if (resolvedDept && resolvedOfficer.role === ROLES.DEPARTMENT_OFFICER) {
      if (!resolvedOfficer.department || resolvedOfficer.department.toString() !== resolvedDept._id.toString()) {
        throw new AppError(
          'Selected officer does not belong to the specified department',
          400,
          'DEPARTMENT_MISMATCH'
        );
      }
    } else if (!resolvedDept && resolvedOfficer.department) {
      grievance.department = resolvedOfficer.department;
    }

    grievance.assignedTo = resolvedOfficer._id;
  }

  const prevStatus = grievance.status;
  if (
    (grievance.department || grievance.assignedTo) &&
    [GRIEVANCE_STATUS.SUBMITTED, GRIEVANCE_STATUS.UNDER_REVIEW, GRIEVANCE_STATUS.REOPENED].includes(grievance.status)
  ) {
    grievance.status = GRIEVANCE_STATUS.ASSIGNED;
  }

  const parts = [];
  if (resolvedDept) parts.push(`department "${resolvedDept.name}"`);
  if (resolvedOfficer) parts.push(`officer "${resolvedOfficer.name}"`);
  if (assignedTo === null) parts.push('unassigned officer');

  grievance.activityHistory.push({
    action: ACTIVITY_ACTIONS.ASSIGNED,
    fromStatus: prevStatus,
    toStatus: grievance.status,
    note: note || `Assigned to ${parts.join(' / ')}`,
    performedBy: adminUser._id,
    performedByRole: adminUser.role,
  });

  await grievance.save();
  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const updateGrievanceStatus = async (grievanceId, { status: nextStatus, resolutionRemarks, note }, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);

  if (nextStatus === GRIEVANCE_STATUS.REOPENED) {
    throw new AppError('Use the reopen endpoint to reopen a grievance', 400, 'USE_REOPEN_ENDPOINT');
  }

  const currentStatus = grievance.status;
  if (currentStatus === nextStatus) {
    throw new AppError(`Grievance is already in "${currentStatus}" status`, 400, 'STATUS_UNCHANGED');
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowedNext.includes(nextStatus)) {
    throw new AppError(
      `Invalid status transition from "${currentStatus}" to "${nextStatus}". Allowed transitions: ${allowedNext.join(', ') || 'none'}.`,
      400,
      'INVALID_TRANSITION'
    );
  }

  if (nextStatus === GRIEVANCE_STATUS.ASSIGNED && !grievance.department && !grievance.assignedTo) {
    throw new AppError(
      'Assign a department or officer using the assign endpoint before marking status as Assigned',
      400,
      'ASSIGNMENT_REQUIRED'
    );
  }

  if (nextStatus === GRIEVANCE_STATUS.RESOLVED) {
    if (!resolutionRemarks || resolutionRemarks.trim().length < 5) {
      throw new AppError(
        'Resolution remarks (at least 5 characters) are required when resolving a grievance',
        400,
        'RESOLUTION_REMARKS_REQUIRED'
      );
    }
    grievance.resolutionRemarks = resolutionRemarks.trim();
    grievance.resolvedBy = user._id;
    grievance.resolvedAt = new Date();
  }

  if (nextStatus === GRIEVANCE_STATUS.REJECTED) {
    const reason = (resolutionRemarks || note || '').trim();
    if (reason.length < 5) {
      throw new AppError(
        'A rejection reason (at least 5 characters) is required when rejecting a grievance',
        400,
        'REJECTION_REASON_REQUIRED'
      );
    }
    grievance.resolutionRemarks = reason;
    grievance.resolvedBy = user._id;
    grievance.resolvedAt = new Date();
  }

  grievance.status = nextStatus;
  grievance.activityHistory.push({
    action: ACTIVITY_ACTIONS.STATUS_CHANGED,
    fromStatus: currentStatus,
    toStatus: nextStatus,
    note: note || resolutionRemarks || `Status updated from ${currentStatus} to ${nextStatus}`,
    performedBy: user._id,
    performedByRole: user.role,
  });

  await grievance.save();
  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const updateGrievancePriority = async (grievanceId, { priority, note }, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);
  const previousPriority = grievance.priority;

  if (previousPriority === priority) {
    throw new AppError(`Grievance already has "${priority}" priority`, 400, 'PRIORITY_UNCHANGED');
  }

  grievance.priority = priority;
  grievance.priorityRank = PRIORITY_WEIGHT[priority] || 2;
  grievance.activityHistory.push({
    action: ACTIVITY_ACTIONS.PRIORITY_CHANGED,
    fromStatus: grievance.status,
    toStatus: grievance.status,
    note: note || `Priority changed from ${previousPriority} to ${priority}`,
    performedBy: user._id,
    performedByRole: user.role,
  });

  await grievance.save();
  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const reopenGrievance = async (grievanceId, { reason }, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);

  if (user.role === ROLES.DEPARTMENT_OFFICER) {
    throw new AppError('Only the submitting student or an admin can reopen a grievance', 403, 'FORBIDDEN');
  }

  if (!REOPENABLE_STATUSES.includes(grievance.status)) {
    throw new AppError(
      `Only Resolved or Rejected grievances can be reopened (current status: "${grievance.status}")`,
      400,
      'NOT_REOPENABLE'
    );
  }

  const { maxReopenCount } = getConfig();
  if (grievance.reopenedCount >= maxReopenCount) {
    throw new AppError(
      `This grievance has reached the maximum reopen limit (${maxReopenCount}). Please submit a new grievance.`,
      400,
      'REOPEN_LIMIT_REACHED'
    );
  }

  const prevStatus = grievance.status;
  grievance.status = GRIEVANCE_STATUS.REOPENED;
  grievance.reopenedCount += 1;
  grievance.lastReopenedAt = new Date();
  grievance.resolvedAt = null;
  grievance.resolvedBy = null;

  grievance.activityHistory.push({
    action: ACTIVITY_ACTIONS.REOPENED,
    fromStatus: prevStatus,
    toStatus: GRIEVANCE_STATUS.REOPENED,
    note: reason,
    performedBy: user._id,
    performedByRole: user.role,
  });

  await grievance.save();
  await grievance.populate(GRIEVANCE_POPULATE);
  await grievance.populate('activityHistory.performedBy', 'name email role');
  return grievance;
};

const deleteGrievance = async (grievanceId, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);

  if (user.role === ROLES.STUDENT && grievance.status !== GRIEVANCE_STATUS.SUBMITTED) {
    throw new AppError(
      'Students can only delete grievances while they are still in "Submitted" status',
      400,
      'CANNOT_DELETE_PROCESSED'
    );
  }

  if (user.role === ROLES.DEPARTMENT_OFFICER) {
    throw new AppError('Department officers cannot delete grievances', 403, 'FORBIDDEN');
  }

  await Comment.deleteMany({ grievance: grievance._id });
  await Grievance.findByIdAndDelete(grievance._id);

  return { id: grievance._id, trackingId: grievance.trackingId };
};

const getComments = async (grievanceId, user) => {
  await findAndAuthorizeGrievance(grievanceId, user);

  const filter = { grievance: grievanceId };
  if (user.role === ROLES.STUDENT) {
    filter.isInternal = false;
  }

  return Comment.find(filter)
    .populate('author', 'name email role')
    .sort({ createdAt: 1 })
    .lean();
};

const addComment = async (grievanceId, { body, isInternal = false }, user) => {
  const grievance = await findAndAuthorizeGrievance(grievanceId, user);

  if (user.role === ROLES.STUDENT && isInternal) {
    throw new AppError('Students cannot create internal staff notes', 403, 'FORBIDDEN');
  }

  const comment = await Comment.create({
    grievance: grievance._id,
    author: user._id,
    authorRole: user.role,
    body,
    isInternal: user.role === ROLES.STUDENT ? false : Boolean(isInternal),
  });

  if (!comment.isInternal) {
    grievance.activityHistory.push({
      action: ACTIVITY_ACTIONS.COMMENT_ADDED,
      fromStatus: grievance.status,
      toStatus: grievance.status,
      note: 'New comment posted',
      performedBy: user._id,
      performedByRole: user.role,
    });
    await grievance.save();
  }

  await comment.populate('author', 'name email role');
  return comment;
};

module.exports = {
  buildScopeFilter,
  canAccessGrievance,
  createGrievance,
  listGrievances,
  getGrievanceById,
  updateGrievanceDetails,
  assignGrievance,
  updateGrievanceStatus,
  updateGrievancePriority,
  reopenGrievance,
  deleteGrievance,
  getComments,
  addComment,
};
