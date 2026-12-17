import { http } from "../http";
import type { User } from "../types";

export const authApi = {
  me: () => http.get<{ data: User }>("/auth/me").then((r) => r.data.data),
  login: (body: { email: string; password: string }) =>
    http.post<{ data: User }>("/auth/login", body).then((r) => r.data.data),
  register: (body: { name: string; email: string; password: string }) =>
    http.post<{ data: User }>("/auth/register", body).then((r) => r.data.data),
  logout: () => http.post("/auth/logout").then(() => null),
};