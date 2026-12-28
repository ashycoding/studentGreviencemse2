import api from './client';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  getMe: () => api.get('/auth/me').then((r) => r.data),
  updateMe: (payload) => api.patch('/auth/me', payload).then((r) => r.data),
  changePassword: (payload) => api.patch('/auth/change-password', payload).then((r) => r.data),
};

export const grievanceApi = {
  list: (params, signal) => api.get('/grievances', { params, signal }).then((r) => r.data),
  getById: (id, signal) => api.get(`/grievances/${id}`, { signal }).then((r) => r.data),
  create: (payload) => api.post('/grievances', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/grievances/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/grievances/${id}`).then((r) => r.data),
  assign: (id, payload) => api.patch(`/grievances/${id}/assign`, payload).then((r) => r.data),
  updateStatus: (id, payload) => api.patch(`/grievances/${id}/status`, payload).then((r) => r.data),
  updatePriority: (id, payload) => api.patch(`/grievances/${id}/priority`, payload).then((r) => r.data),
  reopen: (id, payload) => api.post(`/grievances/${id}/reopen`, payload).then((r) => r.data),
  getComments: (id, signal) => api.get(`/grievances/${id}/comments`, { signal }).then((r) => r.data),
  addComment: (id, payload) => api.post(`/grievances/${id}/comments`, payload).then((r) => r.data),
};

export const catalogApi = {
  getCategories: (includeInactive = false) =>
    api.get('/categories', { params: includeInactive ? { includeInactive: 'true' } : undefined }).then((r) => r.data),
  createCategory: (payload) => api.post('/categories', payload).then((r) => r.data),
  updateCategory: (id, payload) => api.patch(`/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id) => api.delete(`/categories/${id}`).then((r) => r.data),

  getDepartments: (includeInactive = false) =>
    api.get('/departments', { params: includeInactive ? { includeInactive: 'true' } : undefined }).then((r) => r.data),
  createDepartment: (payload) => api.post('/departments', payload).then((r) => r.data),
  updateDepartment: (id, payload) => api.patch(`/departments/${id}`, payload).then((r) => r.data),
  deleteDepartment: (id) => api.delete(`/departments/${id}`).then((r) => r.data),
};

export const userApi = {
  list: (params, signal) => api.get('/users', { params, signal }).then((r) => r.data),
  listOfficers: (department) =>
    api.get('/users/officers', { params: department ? { department } : undefined }).then((r) => r.data),
  update: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
};

export const statsApi = {
  getDashboard: (signal) => api.get('/stats/dashboard', { signal }).then((r) => r.data),
  getDepartments: (signal) => api.get('/stats/departments', { signal }).then((r) => r.data),
};
