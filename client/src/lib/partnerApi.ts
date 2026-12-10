import axios from "axios";

export const PARTNER_TOKEN_KEY = "partner_token";

// separate from the customer "api" helper: different token, different login page
const partnerApi = axios.create({ baseURL: import.meta.env.VITE_API_URL });

partnerApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(PARTNER_TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

partnerApi.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    // 401 = bad or expired token, 403 = account disabled
    if ((status === 401 || status === 403) && !window.location.pathname.startsWith("/delivery/login")) {
      localStorage.removeItem(PARTNER_TOKEN_KEY);
      window.location.href = "/delivery/login";
    }
    return Promise.reject(error);
  }
);

export default partnerApi;