import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API_BASE = `${BACKEND_URL}/api`;

// Note: withCredentials=false because ingress sets `Access-Control-Allow-Origin: *`,
// which is incompatible with credentialed cross-origin requests. Auth flows via Bearer token.
const api = axios.create({
  baseURL: API_BASE,
});

// Attach bearer token from localStorage as fallback (since cross-site cookies may be blocked)
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("zc_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401) {
      // Could trigger logout, but let pages handle
    }
    return Promise.reject(err);
  }
);

export default api;

export function formatErr(detail) {
  if (detail == null) return "Something went wrong";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail.map((e) => e?.msg || JSON.stringify(e)).join(", ");
  if (detail?.msg) return detail.msg;
  return String(detail);
}

export const rupee = (n) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
