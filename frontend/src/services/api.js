import axios from 'axios';

export const TOKEN_KEY = 'ps_token';
export const FILE_BASE = import.meta.env.VITE_FILE_BASE || '';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/verify-otp');

    if (status === 401 && !isAuthCall && localStorage.getItem(TOKEN_KEY)) {
      // Session expired: clear it and return to the one common login page
      localStorage.removeItem(TOKEN_KEY);
      if (window.location.pathname !== '/login') window.location.assign('/login');
    }

    error.userMessage =
      error.response?.data?.message ||
      (error.code === 'ECONNABORTED' ? 'The request timed out. Please try again.' : null) ||
      (error.request && !error.response ? 'Cannot reach the server. Check that the backend is running.' : null) ||
      error.message ||
      'Something went wrong.';
    return Promise.reject(error);
  }
);

export const errMsg = (e) => e?.userMessage || e?.message || 'Something went wrong.';

export const imgUrl = (src) => (src && src.startsWith('/uploads') ? FILE_BASE + src : src);

export default api;
