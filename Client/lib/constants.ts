import type { UserRole } from "./types";

export const NAVIGATION: Record<UserRole, { id: string; label: string; href: string }[]> = {
  ADMIN: [
    { id: "overview", label: "Overview", href: "/overview" },
    { id: "batches", label: "Batches", href: "/batches" },
    { id: "exams", label: "Examinations", href: "/exams" },
    { id: "users", label: "People", href: "/users" },
  ],
  INSTRUCTOR: [
    { id: "overview", label: "Overview", href: "/overview" },
    { id: "batches", label: "My batches", href: "/batches" },
    { id: "exams", label: "Examinations", href: "/exams" },
  ],
  STUDENT: [
    { id: "overview", label: "Overview", href: "/overview" },
    { id: "batches", label: "My classes", href: "/batches" },
    { id: "exams", label: "Examinations", href: "/exams" },
    { id: "attempts", label: "Exam history", href: "/attempts" },
    { id: "results", label: "My results", href: "/results" },
  ],
};