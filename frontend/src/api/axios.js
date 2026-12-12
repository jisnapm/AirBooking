import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const api = axios.create({ baseURL: API_URL });

export function clearSession() {
  localStorage.removeItem("access");
  localStorage.removeItem("refresh");
  localStorage.removeItem("user");
}

// Attach the access token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("access");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the access token expired, refresh once and retry the request
let refreshing = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    const refresh = localStorage.getItem("refresh");
    const isAuthCall = original.url.startsWith("/auth/");

    if (error.response?.status === 401 && !original._retry && refresh && !isAuthCall) {
      original._retry = true;
      try {
        // Share one refresh call between simultaneous requests: the backend
        // rotates refresh tokens, so a second call with the old one would fail.
        refreshing =
          refreshing ||
          axios
            .post(`${API_URL}/auth/token/refresh/`, { refresh })
            .finally(() => { refreshing = null; });
        const { data } = await refreshing;
        localStorage.setItem("access", data.access);
        localStorage.setItem("refresh", data.refresh);
        original.headers.Authorization = `Bearer ${data.access}`;
        return api(original);
      } catch {
        clearSession();
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export default api;