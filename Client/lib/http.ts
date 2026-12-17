import axios, { AxiosError } from "axios";

export const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api",
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

http.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    const message =
      error.response?.data?.message ||
      error.message ||
      `Request failed (${error.response?.status ?? "network"})`;
    return Promise.reject(new Error(message));
  },
);

/** Extract { data, meta } from an axios response, matching the original apiRequest shape. */
export function unwrap<T>(response: { data: { data: T; meta?: Record<string, unknown> } }) {
  return response.data;
}