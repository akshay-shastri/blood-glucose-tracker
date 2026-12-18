const API_BASE = '/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('sweety_token');

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, config);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const errorMsg = data.error || data.message || `Request failed with status ${response.status}`;
    const err = new Error(errorMsg);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  login: (credentials) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),
  register: (userData) =>
    request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData),
    }),
  getMe: () => request('/auth/me'),
};

export const readingApi = {
  getReadings: (params = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page);
    if (params.limit) query.append('limit', params.limit);
    if (params.startDate) query.append('startDate', params.startDate);
    if (params.endDate) query.append('endDate', params.endDate);
    if (params.slot) query.append('slot', params.slot);
    const qs = query.toString();
    return request(`/readings${qs ? `?${qs}` : ''}`);
  },
  getReadingById: (id) => request(`/readings/${id}`),
  createReading: (readingData) =>
    request('/readings', {
      method: 'POST',
      body: JSON.stringify(readingData),
    }),
  updateReading: (id, readingData) =>
    request(`/readings/${id}`, {
      method: 'PUT',
      body: JSON.stringify(readingData),
    }),
  deleteReading: (id) =>
    request(`/readings/${id}`, {
      method: 'DELETE',
    }),
};

export const reportApi = {
  getReports: (date) => {
    const query = date ? `?date=${encodeURIComponent(date)}` : '';
    return request(`/reports${query}`);
  },
};
