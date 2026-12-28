export const ROLES = {
  STUDENT: 'student',
  ADMIN: 'admin',
  DEPARTMENT_OFFICER: 'department_officer',
};

export const ROLE_LABELS = {
  student: 'Student',
  department_officer: 'Department Officer',
  admin: 'Administrator',
};

export const GRIEVANCE_STATUSES = [
  'Submitted',
  'Under Review',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
  'Reopened',
];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

export const ALLOWED_STATUS_TRANSITIONS = {
  Submitted: ['Under Review', 'Assigned', 'Rejected'],
  'Under Review': ['Assigned', 'In Progress', 'Resolved', 'Rejected'],
  Assigned: ['In Progress', 'Under Review', 'Resolved', 'Rejected'],
  'In Progress': ['Resolved', 'Rejected', 'Assigned', 'Under Review'],
  Resolved: [],
  Rejected: [],
  Reopened: ['Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected'],
};

export const STUDENT_EDITABLE_STATUSES = ['Submitted', 'Under Review'];
export const REOPENABLE_STATUSES = ['Resolved', 'Rejected'];

export const getHomeRouteForRole = (role) => {
  switch (role) {
    case ROLES.ADMIN:
      return '/admin/dashboard';
    case ROLES.DEPARTMENT_OFFICER:
      return '/officer/dashboard';
    default:
      return '/student/dashboard';
  }
};

export const getGrievanceDetailRoute = (role, id) => {
  switch (role) {
    case ROLES.ADMIN:
      return `/admin/grievances/${id}`;
    case ROLES.DEPARTMENT_OFFICER:
      return `/officer/grievances/${id}`;
    default:
      return `/student/grievances/${id}`;
  }
};

export const getGrievancesListRoute = (role) => {
  switch (role) {
    case ROLES.ADMIN:
      return '/admin/grievances';
    case ROLES.DEPARTMENT_OFFICER:
      return '/officer/grievances';
    default:
      return '/student/grievances';
  }
};

export const STATUS_COLORS = {
  Submitted: '#64748b',
  'Under Review': '#2563eb',
  Assigned: '#4f46e5',
  'In Progress': '#d97706',
  Resolved: '#059669',
  Rejected: '#e11d48',
  Reopened: '#7c3aed',
};

export const PRIORITY_COLORS = {
  Low: '#64748b',
  Medium: '#2563eb',
  High: '#d97706',
  Urgent: '#e11d48',
};

export const CATEGORY_COLORS = [
  '#1d4ed8',
  '#0d9488',
  '#4f46e5',
  '#d97706',
  '#7c3aed',
  '#059669',
  '#e11d48',
];
