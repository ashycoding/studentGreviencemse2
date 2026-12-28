const mongoose = require('mongoose');
const Grievance = require('../models/Grievance');
const { buildScopeFilter } = require('./grievanceService');
const {
  ROLES,
  GRIEVANCE_STATUS,
  OPEN_STATUSES,
} = require('../config/constants');

const mapCounts = (rows) => {
  const out = {};
  for (const row of rows) {
    out[row._id || 'Unassigned'] = row.count;
  }
  return out;
};

const getDashboardStats = async (user) => {
  const match = buildScopeFilter(user);

  const [facetResult] = await Grievance.aggregate([
    { $match: match },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              open: {
                $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] },
              },
              resolved: {
                $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.RESOLVED] }, 1, 0] },
              },
              rejected: {
                $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.REJECTED] }, 1, 0] },
              },
              reopened: {
                $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.REOPENED] }, 1, 0] },
              },
              unassigned: {
                $sum: { $cond: [{ $eq: ['$assignedTo', null] }, 1, 0] },
              },
            },
          },
        ],
        byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
        byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
        byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        resolutionTime: [
          {
            $match: {
              status: GRIEVANCE_STATUS.RESOLVED,
              resolvedAt: { $ne: null },
            },
          },
          {
            $project: {
              hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 1000 * 60 * 60] },
            },
          },
          {
            $group: {
              _id: null,
              avgResolutionHours: { $avg: '$hours' },
            },
          },
        ],
        monthlyTrend: [
          {
            $group: {
              _id: {
                year: { $year: '$createdAt' },
                month: { $month: '$createdAt' },
              },
              count: { $sum: 1 },
            },
          },
          { $sort: { '_id.year': -1, '_id.month': -1 } },
          { $limit: 6 },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
        ],
      },
    },
  ]);

  const summary = facetResult.totals[0] || {
    total: 0,
    open: 0,
    resolved: 0,
    rejected: 0,
    reopened: 0,
    unassigned: 0,
  };

  const avgHours = facetResult.resolutionTime[0]?.avgResolutionHours ?? null;

  return {
    scope: user.role,
    summary: {
      total: summary.total,
      open: summary.open,
      resolved: summary.resolved,
      rejected: summary.rejected,
      reopened: summary.reopened,
      ...(user.role !== ROLES.STUDENT ? { unassigned: summary.unassigned } : {}),
      avgResolutionHours: avgHours !== null ? Number(avgHours.toFixed(2)) : null,
    },
    byStatus: mapCounts(facetResult.byStatus),
    byCategory: mapCounts(facetResult.byCategory),
    byPriority: mapCounts(facetResult.byPriority),
    monthlyTrend: facetResult.monthlyTrend.map((row) => ({
      year: row._id.year,
      month: row._id.month,
      count: row.count,
    })),
  };
};

const getDepartmentStats = async (user) => {
  const match = {};
  if (user.role === ROLES.DEPARTMENT_OFFICER) {
    const deptId = user.department?._id || user.department;
    if (!deptId) {
      return [];
    }
    match.department = new mongoose.Types.ObjectId(deptId.toString());
  }

  const rows = await Grievance.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$department',
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.IN_PROGRESS] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.RESOLVED] }, 1, 0] } },
        rejected: { $sum: { $cond: [{ $eq: ['$status', GRIEVANCE_STATUS.REJECTED] }, 1, 0] } },
        urgent: { $sum: { $cond: [{ $eq: ['$priority', 'Urgent'] }, 1, 0] } },
        high: { $sum: { $cond: [{ $eq: ['$priority', 'High'] }, 1, 0] } },
        avgResolutionMs: {
          $avg: {
            $cond: [
              { $and: [{ $eq: ['$status', GRIEVANCE_STATUS.RESOLVED] }, { $ne: ['$resolvedAt', null] }] },
              { $subtract: ['$resolvedAt', '$createdAt'] },
              null,
            ],
          },
        },
      },
    },
    {
      $lookup: {
        from: 'departments',
        localField: '_id',
        foreignField: '_id',
        as: 'departmentInfo',
      },
    },
    {
      $unwind: {
        path: '$departmentInfo',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        departmentId: '$_id',
        departmentName: { $ifNull: ['$departmentInfo.name', 'Unassigned'] },
        departmentCode: { $ifNull: ['$departmentInfo.code', 'NONE'] },
        total: 1,
        open: 1,
        inProgress: 1,
        resolved: 1,
        rejected: 1,
        highPriorityCount: { $add: ['$urgent', '$high'] },
        resolutionRate: {
          $cond: [
            { $gt: ['$total', 0] },
            { $round: [{ $multiply: [{ $divide: ['$resolved', '$total'] }, 100] }, 1] },
            0,
          ],
        },
        avgResolutionHours: {
          $cond: [
            { $ne: ['$avgResolutionMs', null] },
            { $round: [{ $divide: ['$avgResolutionMs', 1000 * 60 * 60] }, 2] },
            null,
          ],
        },
      },
    },
    { $sort: { total: -1, departmentName: 1 } },
  ]);

  return rows;
};

module.exports = { getDashboardStats, getDepartmentStats };
