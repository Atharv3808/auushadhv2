import axios from 'axios';

export const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: `${API_ORIGIN}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add JWT token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (refreshToken) {
          const response = await api.post('/auth/token/refresh/', { refresh: refreshToken });
          localStorage.setItem('access_token', response.data.access);
          return api(originalRequest);
        }
      } catch (refreshError) {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Backend error responses come in two shapes: legacy `{detail: "..."}` for views that
// return Response() directly, and the standardized `{error: {message, code, details}}`
// envelope (Section 19) for anything that raises a DRF exception. Callers should use this
// instead of reaching into response.data directly.
export function extractErrorMessage(err: any, fallback = 'Something went wrong.'): string {
  const data = err?.response?.data;
  if (!data) return fallback;
  if (data.error?.message) return data.error.message;
  if (data.detail) {
    if (typeof data.detail === 'string') return data.detail;
    if (Array.isArray(data.detail)) return data.detail.map((d: any) => String(d)).join(' • ');
  }
  if (typeof data === 'string') return data;
  // Handle field-level errors and ErrorDetail objects
  const errorParts: string[] = [];
  Object.entries(data).forEach(([field, messages]) => {
    const msgs = Array.isArray(messages) ? messages : [messages];
    msgs.forEach((msg: any) => {
      errorParts.push(`${field}: ${String(msg)}`);
    });
  });
  if (errorParts.length > 0) {
    return errorParts.join(' • ');
  }
  return fallback;
}

export default api;
