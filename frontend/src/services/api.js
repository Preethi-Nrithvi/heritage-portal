import axios from "axios";

export const TOKEN_STORAGE_KEY = "heritage_portal_token";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:5000",
  timeout: 5000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export async function getHealth() {
  const response = await api.get("/api/health");
  return response.data;
}

export async function registerUser(payload) {
  const response = await api.post("/api/auth/register", payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await api.post("/api/auth/login", payload);
  return response.data;
}

export async function getCurrentUser() {
  const response = await api.get("/api/auth/me");
  return response.data;
}

export async function checkAdminAccess() {
  const response = await api.get("/api/auth/admin-check");
  return response.data;
}

export async function getDistricts() {
  const response = await api.get("/api/districts");
  return response.data;
}

export async function getCategories(module = "heritage") {
  const response = await api.get("/api/categories", {
    params: module ? { module } : undefined,
  });
  return response.data;
}

export async function getSites(page = 1, perPage = 9) {
  const response = await api.get("/api/sites", {
    params: { page, per_page: perPage },
  });
  return response.data;
}

export async function getSiteById(siteId) {
  const response = await api.get(`/api/sites/${siteId}`);
  return response.data;
}

export async function getMySites() {
  const response = await api.get("/api/sites/mine");
  return response.data;
}

export async function createSite(payload) {
  const response = await api.post("/api/sites", payload);
  return response.data;
}

export default api;
