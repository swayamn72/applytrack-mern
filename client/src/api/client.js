import axios from 'axios';

export const TOKEN_KEY = 'applytrack_token';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Lets AuthContext log the user out when any request comes back 401.
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.startsWith('/auth/')) onUnauthorized();
    return Promise.reject(err);
  }
);

/** Turns any axios error into { message, fieldErrors } for display. */
export function parseApiError(err) {
  if (!err.response) return { message: 'Cannot reach the server. Is the API running?', fieldErrors: {} };
  const { message = 'Something went wrong', details = [] } = err.response.data?.error || {};
  const fieldErrors = Object.fromEntries(details.map((d) => [d.field, d.message]));
  return { message, fieldErrors };
}

export default api;
