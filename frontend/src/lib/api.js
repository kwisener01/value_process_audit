import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const TOKEN_KEY = "vsm_session_token";

export const getToken = () => {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setToken = (t) => {
  try {
    if (t) window.localStorage.setItem(TOKEN_KEY, t);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch (err) {
    console.warn("localStorage unavailable", err);
  }
};

export const clearToken = () => setToken(null);

// Authenticated client — uses Bearer token from localStorage (NOT cookies).
// This avoids CORS preflight issues with Cloudflare's edge wildcard response.
export const api = axios.create({
  baseURL: API,
  withCredentials: false,
  timeout: 120000,
});

api.interceptors.request.use((config) => {
  const t = getToken();
  if (t) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${t}`;
  }
  return config;
});

// Global 402 handler — prompt user to upgrade when they hit a plan limit.
api.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err?.response?.status === 402 && typeof window !== "undefined") {
      const detail = err.response.data?.detail || "Plan limit reached. Please upgrade.";
      // Let callers handle the error, but also surface a global hint in case they don't.
      err.isPlanLimit = true;
      err.planLimitDetail = detail;
    }
    return Promise.reject(err);
  },
);

// Public client — no auth, no credentials.
export const publicApi = axios.create({
  baseURL: API,
  withCredentials: false,
  timeout: 120000,
});

export const fmtUSD = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return n.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
};

export const fmtInt = (n) => {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return Math.round(n).toLocaleString("en-US");
};

export const fmtNum = (n, digits = 1) => {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return Number(n).toLocaleString("en-US", { maximumFractionDigits: digits });
};
