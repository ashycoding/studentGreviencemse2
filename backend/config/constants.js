const ROLES = Object.freeze({
  STUDENT: 'student',
  ADMIN: 'admin',
  DEPARTMENT_OFFICER: 'department_officer',
});

const ROLE_LIST = Object.freeze(Object.values(ROLES));

const GRIEVANCE_STATUS = Object.freeze({
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  REOPENED: 'Reopened',
});

const GRIEVANCE_STATUS_LIST = Object.freeze(Object.values(GRIEVANCE_STATUS));

const OPEN_STATUSES = Object.freeze([
  GRIEVANCE_STATUS.SUBMITTED,
  GRIEVANCE_STATUS.UNDER_REVIEW,
  GRIEVANCE_STATUS.ASSIGNED,
  GRIEVANCE_STATUS.IN_PROGRESS,
  GRIEVANCE_STATUS.REOPENED,
]);

const STUDENT_EDITABLE_STATUSES = Object.freeze([
  GRIEVANCE_STATUS.SUBMITTED,
  GRIEVANCE_STATUS.UNDER_REVIEW,
]);

const REOPENABLE_STATUSES = Object.freeze([
  GRIEVANCE_STATUS.RESOLVED,
  GRIEVANCE_STATUS.REJECTED,
]);

const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  [GRIEVANCE_STATUS.SUBMITTED]: [
    GRIEVANCE_STATUS.UNDER_REVIEW,
    GRIEVANCE_STATUS.ASSIGNED,
    GRIEVANCE_STATUS.REJECTED,
  ],
  [GRIEVANCE_STATUS.UNDER_REVIEW]: [
    GRIEVANCE_STATUS.ASSIGNED,
    GRIEVANCE_STATUS.IN_PROGRESS,
    GRIEVANCE_STATUS.RESOLVED,
    GRIEVANCE_STATUS.REJECTED,
  ],
  [GRIEVANCE_STATUS.ASSIGNED]: [
    GRIEVANCE_STATUS.IN_PROGRESS,
    GRIEVANCE_STATUS.UNDER_REVIEW,
    GRIEVANCE_STATUS.RESOLVED,
    GRIEVANCE_STATUS.REJECTED,
  ],
  [GRIEVANCE_STATUS.IN_PROGRESS]: [
    GRIEVANCE_STATUS.RESOLVED,
    GRIEVANCE_STATUS.REJECTED,
    GRIEVANCE_STATUS.ASSIGNED,
    GRIEVANCE_STATUS.UNDER_REVIEW,
  ],
  [GRIEVANCE_STATUS.RESOLVED]: [GRIEVANCE_STATUS.REOPENED],
  [GRIEVANCE_STATUS.REJECTED]: [GRIEVANCE_STATUS.REOPENED],
  [GRIEVANCE_STATUS.REOPENED]: [
    GRIEVANCE_STATUS.UNDER_REVIEW,
    GRIEVANCE_STATUS.ASSIGNED,
    GRIEVANCE_STATUS.IN_PROGRESS,
    GRIEVANCE_STATUS.RESOLVED,
    GRIEVANCE_STATUS.REJECTED,
  ],
});

const PRIORITIES = Object.freeze({
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
});

const PRIORITY_LIST = Object.freeze(Object.values(PRIORITIES));

const PRIORITY_WEIGHT = Object.freeze({
  [PRIORITIES.LOW]: 1,
  [PRIORITIES.MEDIUM]: 2,
  [PRIORITIES.HIGH]: 3,
  [PRIORITIES.URGENT]: 4,
});

const DEFAULT_DEPARTMENTS = Object.freeze([
  { name: 'Academic Affairs', code: 'ACAD', description: 'Curriculum, exams, grading, and faculty concerns' },
  { name: 'Hostel & Housing', code: 'HOST', description: 'Hostel maintenance, room allocation, and mess issues' },
  { name: 'Transport', code: 'TRNS', description: 'Campus bus routes, schedules, and passes' },
  { name: 'IT & Infrastructure', code: 'ITIN', description: 'Wi-Fi, labs, classrooms, and campus facilities' },
  { name: 'Library', code: 'LIBR', description: 'Books, journals, seating, and digital resources' },
  { name: 'Finance & Accounts', code: 'FINA', description: 'Fees, scholarships, refunds, and billing' },
  { name: 'General Administration', code: 'ADMN', description: 'General administrative and miscellaneous grievances' },
]);

const DEFAULT_CATEGORIES = Object.freeze([
  { name: 'Academic', description: 'Courses, examinations, attendance, and grades', departmentCode: 'ACAD' },
  { name: 'Hostel', description: 'Hostel rooms, utilities, sanitation, and mess', departmentCode: 'HOST' },
  { name: 'Transport', description: 'Bus routes, delays, safety, and transport passes', departmentCode: 'TRNS' },
  { name: 'Infrastructure', description: 'Classrooms, labs, electricity, water, and Wi-Fi', departmentCode: 'ITIN' },
  { name: 'Library', description: 'Library resources, timing, and access', departmentCode: 'LIBR' },
  { name: 'Finance', description: 'Tuition fees, scholarships, and payment receipts', departmentCode: 'FINA' },
  { name: 'Other', description: 'Any other student grievance', departmentCode: 'ADMN' },
]);

const ACTIVITY_ACTIONS = Object.freeze({
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  ASSIGNED: 'ASSIGNED',
  STATUS_CHANGED: 'STATUS_CHANGED',
  PRIORITY_CHANGED: 'PRIORITY_CHANGED',
  REOPENED: 'REOPENED',
  COMMENT_ADDED: 'COMMENT_ADDED',
});

module.exports = {
  ROLES,
  ROLE_LIST,
  GRIEVANCE_STATUS,
  GRIEVANCE_STATUS_LIST,
  OPEN_STATUSES,
  STUDENT_EDITABLE_STATUSES,
  REOPENABLE_STATUSES,
  ALLOWED_STATUS_TRANSITIONS,
  PRIORITIES,
  PRIORITY_LIST,
  PRIORITY_WEIGHT,
  DEFAULT_DEPARTMENTS,
  DEFAULT_CATEGORIES,
  ACTIVITY_ACTIONS,
};
