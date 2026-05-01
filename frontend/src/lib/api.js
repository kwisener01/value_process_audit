import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// Authenticated client — sends cookies. Used for /auth/* and /projects/* routes.
export const api = axios.create({
  baseURL: API,
  withCredentials: true,
  timeout: 120000,
});

// Public client — no credentials, so CORS preflight works with wildcard origins (needed because
// Cloudflare's edge intercepts OPTIONS requests and returns access-control-allow-origin: *).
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
