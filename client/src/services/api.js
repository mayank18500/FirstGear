import axios from 'axios';

let inMemoryAccessToken = null;
let onUnauthorizedCallback = null;
let refreshPromise = null;

export const setAccessToken = (token) => {
  inMemoryAccessToken = token || null;
};

export const getAccessToken = () => inMemoryAccessToken;

export const setOnUnauthorized = (callback) => {
  onUnauthorizedCallback = callback;
};

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  timeout: 60000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  if (inMemoryAccessToken && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }
  return config;
});

const isAuthRoute = (url = '') =>
  url.includes('/auth/login') ||
  url.includes('/auth/register') ||
  url.includes('/auth/refresh') ||
  url.includes('/auth/logout');

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthRoute(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        // Single-flight refresh lock so parallel 401s share one refresh call
        if (!refreshPromise) {
          refreshPromise = api
            .post('/auth/refresh')
            .then((res) => {
              const nextToken = res.data?.data?.accessToken || null;
              setAccessToken(nextToken);
              return nextToken;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }

        const nextToken = await refreshPromise;
        if (nextToken) {
          originalRequest.headers.Authorization = `Bearer ${nextToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        setAccessToken(null);
        if (typeof onUnauthorizedCallback === 'function') {
          onUnauthorizedCallback();
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export const extractApiError = (error, fallback = 'Something went wrong. Please try again.') => {
  const data = error?.response?.data;
  if (data?.error?.details && Array.isArray(data.error.details) && data.error.details.length > 0) {
    return data.error.details[0].message || data.message || fallback;
  }
  return data?.message || error?.message || fallback;
};

export const fetchHealthStatus = async () => {
  try {
    const response = await api.get('/health');
    return {
      ok: true,
      httpStatus: response.status,
      payload: response.data,
    };
  } catch (error) {
    if (error.response && error.response.data) {
      return {
        ok: false,
        httpStatus: error.response.status,
        payload: error.response.data,
      };
    }
    throw error;
  }
};

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((res) => res.data.data),
  login: (payload) => api.post('/auth/login', payload).then((res) => res.data.data),
  refresh: () => api.post('/auth/refresh').then((res) => res.data.data),
  logout: () => api.post('/auth/logout').then((res) => res.data),
  logoutAll: () => api.post('/auth/logout-all').then((res) => res.data),
  me: () => api.get('/auth/me').then((res) => res.data.data),
};

export const courseApi = {
  list: (params) => api.get('/courses', { params }).then((res) => res.data.data.courses),
  get: (id) => api.get(`/courses/${id}`).then((res) => res.data.data.course),
  create: (payload) => api.post('/courses', payload).then((res) => res.data.data.course),
  update: (id, payload) => api.patch(`/courses/${id}`, payload).then((res) => res.data.data.course),
};

export const enquiryApi = {
  list: (params) => api.get('/enquiries', { params }).then((res) => res.data.data),
  create: (payload) => api.post('/enquiries', payload).then((res) => res.data.data.enquiry),
  update: (id, payload) => api.patch(`/enquiries/${id}`, payload).then((res) => res.data.data.enquiry),
  convert: (id, payload) => api.post(`/enquiries/${id}/convert`, payload).then((res) => res.data.data),
};

export const learnerApi = {
  list: (params) => api.get('/learners', { params }).then((res) => res.data.data),
  get: (id) => api.get(`/learners/${id}`).then((res) => res.data.data.learner),
  getMe: () => api.get('/learners/me').then((res) => res.data.data.learner),
  create: (payload) => api.post('/learners', payload).then((res) => res.data.data.learner),
  update: (id, payload) => api.patch(`/learners/${id}`, payload).then((res) => res.data.data.learner),
  updateMe: (payload) => api.patch('/learners/me', payload).then((res) => res.data.data.learner),
  updateStatus: (id, status) =>
    api.patch(`/learners/${id}/status`, { status }).then((res) => res.data.data.learner),
  uploadDocument: (id, formData) =>
    api
      .post(`/learners/${id}/documents`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => res.data.data.document),
};

export const enrollmentApi = {
  list: (params) => api.get('/enrollments', { params }).then((res) => res.data.data),
  create: (payload) => api.post('/enrollments', payload).then((res) => res.data.data.enrollment),
  updateStatus: (id, payload) =>
    api.patch(`/enrollments/${id}/status`, payload).then((res) => res.data.data.enrollment),
};

export const documentApi = {
  verify: (id, payload) =>
    api.patch(`/documents/${id}/verify`, payload).then((res) => res.data.data.document),
  download: async (id, fileName) => {
    const response = await api.get(`/documents/${id}/download`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName || 'document');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const instructorApi = {
  list: (params) => api.get('/instructors', { params }).then((res) => res.data.data.instructors),
  create: (payload) => api.post('/instructors', payload).then((res) => res.data.data.instructor),
  update: (id, payload) =>
    api.patch(`/instructors/${id}`, payload).then((res) => res.data.data.instructor),
};

export const vehicleApi = {
  list: (params) => api.get('/vehicles', { params }).then((res) => res.data.data),
  create: (payload) => api.post('/vehicles', payload).then((res) => res.data.data.vehicle),
  update: (id, payload) =>
    api.patch(`/vehicles/${id}`, payload).then((res) => res.data.data.vehicle),
};

export const lessonApi = {
  list: (params) => api.get('/lessons', { params }).then((res) => res.data.data),
  availability: (params) => api.get('/lessons/availability', { params }).then((res) => res.data.data),
  book: (payload) => api.post('/lessons', payload).then((res) => res.data.data.lesson),
  reschedule: (id, payload) =>
    api.patch(`/lessons/${id}/reschedule`, payload).then((res) => res.data.data.lesson),
  cancel: (id, reason) =>
    api.patch(`/lessons/${id}/cancel`, { reason }).then((res) => res.data),
  complete: (id) => api.patch(`/lessons/${id}/complete`).then((res) => res.data.data.lesson),
  reminders: () => api.get('/lessons/reminders/upcoming').then((res) => res.data.data.reminders),
};

export const progressApi = {
  getMe: () => api.get('/progress/me').then((res) => res.data.data),
  getLearner: (learnerId) => api.get(`/progress/learners/${learnerId}`).then((res) => res.data.data),
  saveAssessment: (lessonId, payload) =>
    api.put(`/progress/lessons/${lessonId}/assessment`, payload).then((res) => res.data.data.assessment),
  updateParentAccess: (learnerId, payload) =>
    api.patch(`/progress/learners/${learnerId}/parent-access`, payload).then((res) => res.data.data),
  getParentView: (shareToken) =>
    api.get(`/progress/parent/${shareToken}`).then((res) => res.data.data),
};

export const theoryApi = {
  getQuestions: (params) => api.get('/theory/questions', { params }).then((res) => res.data.data),
  submit: (answers) => api.post('/theory/submit', { answers }).then((res) => res.data.data.attempt),
  myAttempts: () => api.get('/theory/attempts/me').then((res) => res.data.data.attempts),
};

export const licenceApi = {
  list: (params) => api.get('/licences', { params }).then((res) => res.data.data),
  save: (payload) => api.post('/licences', payload).then((res) => res.data.data.licence),
  verify: (id, payload) =>
    api.patch(`/licences/${id}/verify`, payload).then((res) => res.data.data.licence),
  listTests: (params) => api.get('/licences/tests', { params }).then((res) => res.data.data.tests),
  scheduleTest: (payload) =>
    api.post('/licences/tests', payload).then((res) => res.data.data.test),
  recordResult: (id, payload) =>
    api.patch(`/licences/tests/${id}/result`, payload).then((res) => res.data.data.test),
  addExtraLessons: (enrollmentId, payload) =>
    api
      .post(`/licences/enrollments/${enrollmentId}/extra-lessons`, payload)
      .then((res) => res.data.data.enrollment),
};

export const financeApi = {
  payments: (params) => api.get('/finance/payments', { params }).then((res) => res.data.data),
  recordPayment: (payload) => api.post('/finance/payments', payload).then((res) => res.data.data.payment),
  balances: () => api.get('/finance/balances').then((res) => res.data.data),
  invoices: () => api.get('/finance/invoices').then((res) => res.data.data.invoices),
  createInvoice: (payload) => api.post('/finance/invoices', payload).then((res) => res.data.data.invoice),
  payroll: () => api.get('/finance/payroll').then((res) => res.data.data.records),
  savePayroll: (payload) => api.post('/finance/payroll', payload).then((res) => res.data.data.record),
  expenses: () => api.get('/finance/expenses').then((res) => res.data.data.expenses),
  recordExpense: (payload) => api.post('/finance/expenses', payload).then((res) => res.data.data.expense),
};

export const fleetApi = {
  overview: () => api.get('/fleet/overview').then((res) => res.data.data),
  addService: (payload) => api.post('/fleet/services', payload).then((res) => res.data.data.log),
  addFuel: (payload) => api.post('/fleet/fuel', payload).then((res) => res.data.data.log),
  addFine: (payload) => api.post('/fleet/fines', payload).then((res) => res.data.data.fine),
  updateFineStatus: (id, status) =>
    api.patch(`/fleet/fines/${id}`, { status }).then((res) => res.data.data.fine),
  addDrivingLog: (payload) => api.post('/fleet/driving-logs', payload).then((res) => res.data.data.log),
  reportBreakdown: (payload) =>
    api.post('/fleet/breakdowns', payload).then((res) => res.data.data.report),
  reassignBreakdown: (id) =>
    api.post(`/fleet/breakdowns/${id}/reassign`).then((res) => res.data),
  resolveBreakdown: (id, payload) =>
    api.patch(`/fleet/breakdowns/${id}`, payload).then((res) => res.data.data.report),
};

export const analyticsApi = {
  dashboard: () => api.get('/analytics/dashboard').then((res) => res.data.data),
  downloadCsv: async (type) => {
    const response = await api.get(`/analytics/export?type=${type}`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `firstgear-${type}-report.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },
};

export const adminApi = {
  listUsers: (params) => api.get('/admin/users', { params }).then((res) => res.data.data),
  createUser: (payload) => api.post('/admin/users', payload).then((res) => res.data.data.user),
};

export default api;
