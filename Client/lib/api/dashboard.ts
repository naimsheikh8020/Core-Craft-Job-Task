import { http } from "../http";
import type { DashboardData } from "../types";

export const dashboardApi = {
  get: () => http.get<{ data: DashboardData }>("/dashboard").then((r) => r.data.data),
};