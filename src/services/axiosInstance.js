// import axios from "axios";
import { axiosError } from "./errorHandler";
import { isSessionExpiredReply, showSessionExpired } from "../sessionExpired";

import axios from "axios";
import { USE_MOCK, mockAdapter } from "./mockServer";

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  // the demo (GitHub Pages) and token-less dev: replies come from mockServer.js
  ...(USE_MOCK ? { adapter: mockAdapter } : {}),
});

// Add a request interceptor
axiosInstance.interceptors.request.use(function (config) {
  const token = localStorage.getItem("token");
  if (!token) {
    return config;
  }
  config = {
    ...config,
    headers: { ...config.headers, Authorization: `Bearer ${token}` },
  };
  return config;
});

// Add a response interceptor
// A reply saying the session has expired (even with HTTP 200) puts up the
// Session Expired screen; the caller still gets the reply as usual.
axiosInstance.interceptors.response.use(
  (res) => {
    if (isSessionExpiredReply(res?.status, res?.data)) showSessionExpired();
    return res;
  },
  (err) => {
    console.error("axiosInstance err:", err);
    if (err?.response && isSessionExpiredReply(err.response.status, err.response.data)) {
      showSessionExpired();
    }
    axiosError(err);
  },
);

export { axiosInstance };
