import axios from "axios";

export const TOKEN_KEY = "auth_token";
export const USER_KEY = "auth_user";

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

// send the login token with every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      if (!window.location.href.includes("/login") && !window.location.href.includes("/register")) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

// read the backend message ({ message }) from an error
export const getErrorMessage = (err: unknown): string => {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.message || err.message || "Something went wrong";
  }
  return err instanceof Error ? err.message : "Something went wrong";
};

export default api;