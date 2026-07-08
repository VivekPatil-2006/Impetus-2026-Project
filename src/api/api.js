import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("ecovation_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const extractErrorMessage = (error) => {
  return (
    error?.response?.data?.message ||
    error?.message ||
    "Something went wrong while contacting the server."
  );
};

const unwrap = async (request) => {
  try {
    const response = await request;
    return response.data;
  } catch (error) {
    throw new Error(extractErrorMessage(error));
  }
};

export const authApi = {
  register: (payload) => unwrap(apiClient.post("/auth/register", payload)),
  login: (payload) => unwrap(apiClient.post("/auth/login", payload)),
  me: () => unwrap(apiClient.get("/users/me")),
};

export const reportsApi = {
  create: (formData) =>
    unwrap(
      apiClient.post("/reports", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    ),
  myReports: () => unwrap(apiClient.get("/reports/my")),
  one: (id) => unwrap(apiClient.get(`/reports/${id}`)),
  allForAdmin: () => unwrap(apiClient.get("/admin/reports")),
  assignToDriver: (payload) => unwrap(apiClient.post("/admin/assign", payload)),
  assignWithAI: (reportId) => unwrap(apiClient.post("/admin/assign-ai", { report_id: reportId })),
  listSpotRoutes: () => unwrap(apiClient.get("/admin/spot-routes")),
  createSpotRoute: (payload) => unwrap(apiClient.post("/admin/spot-routes", payload)),
  assignRouteToDriver: (payload) => unwrap(apiClient.post("/admin/routes/assign", payload)),
};

export const usersApi = {
  list: () => unwrap(apiClient.get("/users")),
  drivers: () => unwrap(apiClient.get("/users/drivers")),
  champions: () => unwrap(apiClient.get("/users/champions")),
};

export const driverApi = {
  routes: () => unwrap(apiClient.get("/driver/routes")),
  markCollected: (reportId) =>
    unwrap(apiClient.patch(`/driver/collections/${reportId}`, { status: "completed" })),
};

export const championApi = {
  verify: (reportId) => unwrap(apiClient.patch(`/champion/verify/${reportId}`)),
};

export const rewardsApi = {
  mine: () => unwrap(apiClient.get("/rewards/my")),
};

export const analyticsApi = {
  overview: () => unwrap(apiClient.get("/analytics/overview")),
  reports: () => unwrap(apiClient.get("/analytics/reports")),
};

export const marketplaceApi = {
  list: () => unwrap(apiClient.get("/marketplace")),
  create: (payload) => unwrap(apiClient.post("/marketplace", payload)),
  buy: (id) => unwrap(apiClient.post(`/marketplace/${id}/buy`)),
};

export const collectionSpotsApi = {
  list: () => unwrap(apiClient.get("/collection-spots")),
  create: (payload) => unwrap(apiClient.post("/collection-spots", payload)),
};

export const inventoryApi = {
  list: () => unwrap(apiClient.get("/inventory")),
  create: (payload) => unwrap(apiClient.post("/inventory", payload)),
  remove: (id) => unwrap(apiClient.delete(`/inventory/${id}`)),
};

export const eventsApi = {
  list: () => unwrap(apiClient.get("/events")),
  create: (payload) => unwrap(apiClient.post("/events", payload)),
  remove: (id) => unwrap(apiClient.delete(`/events/${id}`)),
};

export const trainingsApi = {
  list: () => unwrap(apiClient.get("/trainings")),
  create: (payload) => unwrap(apiClient.post("/trainings", payload)),
  remove: (id) => unwrap(apiClient.delete(`/trainings/${id}`)),
};

export default apiClient;
