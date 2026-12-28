const mongoose = require('mongoose');
const {
  GRIEVANCE_STATUS,
  GRIEVANCE_STATUS_LIST,
  PRIORITIES,
  PRIORITY_LIST,
  ACTIVITY_ACTIONS,
} = require('../config/constants');

const activityEntrySchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: Object.values(ACTIVITY_ACTIONS),
    },
    fromStatus: {
      type: String,
      default: null,
    },
    toStatus: {
      type: String,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    performedByRole: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const grievanceSchema = new mongoose.Schema(
  {
    trackingId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2500, 'Description cannot exceed 2500 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      trim: true,
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    categoryRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    priority: {
      type: String,
      enum: PRIORITY_LIST,
      default: PRIORITIES.MEDIUM,
    },
    priorityRank: {
      type: Number,
      default: 2,
      min: 1,
      max: 4,
    },
    status: {
      type: String,
      enum: GRIEVANCE_STATUS_LIST,
      default: GRIEVANCE_STATUS.SUBMITTED,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolutionRemarks: {
      type: String,
      trim: true,
      maxlength: [1500, 'Resolution remarks cannot exceed 1500 characters'],
      default: '',
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    reopenedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastReopenedAt: {
      type: Date,
      default: null,
    },
    activityHistory: {
      type: [activityEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

grievanceSchema.index({ user: 1, createdAt: -1 });
grievanceSchema.index({ department: 1, status: 1, createdAt: -1 });
grievanceSchema.index({ assignedTo: 1, status: 1, createdAt: -1 });
grievanceSchema.index({ status: 1, category: 1, priorityRank: -1, createdAt: -1 });
grievanceSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Grievance', grievanceSchema);
