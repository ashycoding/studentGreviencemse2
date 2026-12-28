const { z } = require('zod');
const { GRIEVANCE_STATUS_LIST, PRIORITY_LIST } = require('../config/constants');
const { objectIdSchema } = require('./authValidators');

const idParamSchema = z.object({
  id: objectIdSchema,
});

const createGrievanceSchema = z
  .object({
    title: z.string().trim().min(5, 'Title must be at least 5 characters').max(140, 'Title cannot exceed 140 characters'),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(2500, 'Description cannot exceed 2500 characters'),
    category: z.string().trim().min(2, 'Category is required').max(60, 'Category cannot exceed 60 characters'),
    priority: z.enum(PRIORITY_LIST).optional(),
  })
  .strict();

const updateGrievanceSchema = z
  .object({
    title: z.string().trim().min(5).max(140).optional(),
    description: z.string().trim().min(10).max(2500).optional(),
    category: z.string().trim().min(2).max(60).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field (title, description, or category) is required',
  });

const assignGrievanceSchema = z
  .object({
    departmentId: objectIdSchema.optional(),
    assignedTo: objectIdSchema.nullable().optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .refine((data) => data.departmentId !== undefined || data.assignedTo !== undefined, {
    message: 'Provide at least departmentId or assignedTo',
  });

const updateStatusSchema = z
  .object({
    status: z.enum(GRIEVANCE_STATUS_LIST),
    resolutionRemarks: z.string().trim().max(1500).optional(),
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

const updatePrioritySchema = z
  .object({
    priority: z.enum(PRIORITY_LIST),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const reopenGrievanceSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(10, 'Please explain why you are reopening this grievance (at least 10 characters)')
      .max(1000, 'Reason cannot exceed 1000 characters'),
  })
  .strict();

const createCommentSchema = z
  .object({
    body: z.string().trim().min(1, 'Comment cannot be empty').max(1500, 'Comment cannot exceed 1500 characters'),
    isInternal: z.boolean().optional(),
  })
  .strict();

const listGrievancesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(GRIEVANCE_STATUS_LIST).optional(),
  category: z.string().trim().max(60).optional(),
  priority: z.enum(PRIORITY_LIST).optional(),
  department: objectIdSchema.optional(),
  assignedTo: z.union([objectIdSchema, z.literal('me'), z.literal('unassigned')]).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'priorityRank', 'status', 'trackingId']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

module.exports = {
  idParamSchema,
  createGrievanceSchema,
  updateGrievanceSchema,
  assignGrievanceSchema,
  updateStatusSchema,
  updatePrioritySchema,
  reopenGrievanceSchema,
  createCommentSchema,
  listGrievancesQuerySchema,
};
