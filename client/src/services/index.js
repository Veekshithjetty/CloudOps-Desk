import api from './api';

const data = (p) => p.then((r) => r.data);

export const authService = {
  login: (body) => data(api.post('/auth/login', body)),
  register: (body) => data(api.post('/auth/register', body)),
  me: () => data(api.get('/auth/me')),
  updateProfile: (body) => data(api.patch('/auth/me', body)),
  changePassword: (body) => data(api.patch('/auth/password', body)),
};

export const incidentService = {
  list: (params) => data(api.get('/incidents', { params })),
  get: (id) => data(api.get(`/incidents/${id}`)),
  create: (body) => data(api.post('/incidents', body)),
  update: (id, body) => data(api.patch(`/incidents/${id}`, body)),
  remove: (id) => data(api.delete(`/incidents/${id}`)),
  changeStatus: (id, body) => data(api.patch(`/incidents/${id}/status`, body)),
  assign: (id, assignedTo) => data(api.patch(`/incidents/${id}/assign`, { assignedTo })),
  activity: (id) => data(api.get(`/incidents/${id}/activity`)),
};

export const userService = { engineers: () => data(api.get('/users/engineers')) };
export const dashboardService = { stats: () => data(api.get('/dashboard/stats')) };
