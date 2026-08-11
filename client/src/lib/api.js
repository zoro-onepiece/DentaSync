import axios from 'axios';

// Vite proxies /api to the Express server in dev (see vite.config.js).
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api',});

// Attach the JWT from localStorage to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('dentasync_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Unwrap the { data } envelope and normalize errors.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const message = err.response?.data?.error?.message || err.message || 'Request failed';
    return Promise.reject(new Error(message));
  }
);

export default api;
