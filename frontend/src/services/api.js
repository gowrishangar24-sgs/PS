import axios from 'axios';

export const TOKEN_KEY = 'ps_token';
const API_URL = import.meta.env.VITE_API_URL || '/api';
export const FILE_BASE = (import.meta.env.VITE_FILE_BASE || API_URL)
  .replace(/\/api\/?$/i, '')
  .replace(/\/+$/, '');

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

export const imageSource = (image) => (
  typeof image === 'string' ? image : typeof image?.url === 'string' ? image.url : ''
);

export const imgUrl = (image) => {
  const src = imageSource(image).trim();
  if (!src || /^(https?:\/\/|data:|blob:)/i.test(src)) return src;
  const path = src.replace(/^\/+/, '');
  if (!/^uploads(?:\/|$|[?#])/i.test(path)) return src;
  return `${FILE_BASE}/${path}`;
};

export default api;
