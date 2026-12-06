import axios from "axios";

export const TOKEN_STORAGE_KEY = "heritage_portal_token";
export const STATEWIDE_DISTRICT_NAME = "Karnataka (Statewide)";

export function orderDistrictsStatewideFirst(districts = []) {
  const statewide = [];
  const others = [];
  for (const dist of districts) {
    if (dist?.name_en === STATEWIDE_DISTRICT_NAME) {
      statewide.push(dist);
    } else {
      others.push(dist);
    }
  }
  return [...statewide, ...others];
}
export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ""
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 5000,
});

export function resolveMediaUrl(url) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  const normalized = url.startsWith("/") ? url : `/${url}`;
  return `${API_BASE_URL}${normalized}`;
}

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

export async function getSites(optionsOrPage = {}, legacyPerPage = 9) {
  const options =
    typeof optionsOrPage === "object" && optionsOrPage !== null
      ? optionsOrPage
      : { page: optionsOrPage, perPage: legacyPerPage };

  const {
    q = "",
    district = "",
    category = "",
    page = 1,
    perPage = 9,
  } = options;

  const params = { page, per_page: perPage };
  const trimmedQ = String(q).trim();
  if (trimmedQ) {
    params.q = trimmedQ.slice(0, 100);
  }
  if (district) {
    params.district = district;
  }
  if (category) {
    params.category = category;
  }

  const response = await api.get("/api/sites", { params });
  return response.data;
}

export async function getMapSites({
  q = "",
  district = "",
  category = "",
} = {}) {
  const params = {};
  const trimmedQ = String(q).trim();
  if (trimmedQ) {
    params.q = trimmedQ.slice(0, 100);
  }
  if (district) {
    params.district = district;
  }
  if (category) {
    params.category = category;
  }

  const response = await api.get("/api/sites/map", { params });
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

export async function uploadSitePhotos(siteId, files) {
  const uploaded = [];
  let lastResponse = null;

  for (const file of files) {
    const formData = new FormData();
    formData.append("photos", file);
    const response = await api.post(`/api/sites/${siteId}/photos`, formData, {
      timeout: 30000,
    });
    lastResponse = response.data;
    if (response.data?.photos) {
      uploaded.push(...response.data.photos);
    }
  }

  return {
    message:
      uploaded.length === 1
        ? lastResponse?.message || "Photo uploaded successfully."
        : `${uploaded.length} photos uploaded successfully.`,
    photo: uploaded[0] || null,
    photos: uploaded,
  };
}

export async function deleteSitePhoto(siteId, mediaId) {
  const response = await api.delete(`/api/sites/${siteId}/photos/${mediaId}`);
  return response.data;
}

export async function getAdminSites({
  status = "pending",
  page = 1,
  perPage = 10,
} = {}) {
  const response = await api.get("/api/admin/sites", {
    params: { status, page, per_page: perPage },
  });
  return response.data;
}

export async function approveAdminSite(siteId) {
  const response = await api.post(`/api/admin/sites/${siteId}/approve`);
  return response.data;
}

export async function rejectAdminSite(siteId, reason) {
  const response = await api.post(`/api/admin/sites/${siteId}/reject`, {
    reason,
  });
  return response.data;
}

export async function deleteAdminSite(siteId) {
  const response = await api.delete(`/api/admin/sites/${siteId}`);
  return response.data;
}

export async function getAdminPhotos({
  status = "pending",
  page = 1,
  perPage = 12,
} = {}) {
  const response = await api.get("/api/admin/photos", {
    params: { status, page, per_page: perPage },
  });
  return response.data;
}

export async function approveAdminPhoto(mediaId) {
  const response = await api.post(`/api/admin/photos/${mediaId}/approve`);
  return response.data;
}

export async function rejectAdminPhoto(mediaId, reason) {
  const response = await api.post(`/api/admin/photos/${mediaId}/reject`, {
    reason,
  });
  return response.data;
}

export async function getEvents({
  month = "",
  district = "",
  upcoming,
  festival,
  page = 1,
  perPage = 50,
} = {}) {
  const params = { page, per_page: perPage };
  if (month) {
    params.month = month;
  }
  if (district) {
    params.district = district;
  }
  if (upcoming !== undefined && upcoming !== "") {
    params.upcoming = upcoming;
  }
  if (festival !== undefined && festival !== "") {
    params.festival = festival;
  }
  const response = await api.get("/api/events", { params });
  return response.data;
}

export async function getEventById(eventId) {
  const response = await api.get(`/api/events/${eventId}`);
  return response.data;
}

export async function createAdminEvent(payload) {
  const response = await api.post("/api/admin/events", payload);
  return response.data;
}

export async function updateAdminEvent(eventId, payload) {
  const response = await api.put(`/api/admin/events/${eventId}`, payload);
  return response.data;
}

export async function deleteAdminEvent(eventId) {
  const response = await api.delete(`/api/admin/events/${eventId}`);
  return response.data;
}

export default api;
