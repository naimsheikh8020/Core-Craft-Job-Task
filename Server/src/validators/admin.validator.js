
import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

export const createUserValidator = zodValidator(
  z.object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(150, "Name must contain at most 150 characters"),
    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(255, "Email must contain at most 255 characters"),
    password: z
      .string()
      .min(8, "Password must contain at least 8 characters"),
    role: z.enum(["INSTRUCTOR", "STUDENT"], {
      message: "Role must be INSTRUCTOR or STUDENT",
    }),
  })
);

export const updateUserStatusValidator = zodValidator(
  z.object({
    isActive: z.boolean(),
  })
);

export const batchValidator = zodValidator(
  z.object({
    name: z.string().trim().min(2).max(150),
    code: z.string().trim().min(2).max(50),
    description: z.string().trim().max(5000).nullable().optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
    status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]).optional(),
  })
);

export const batchUpdateValidator = zodValidator(
  z.object({
    name: z.string().trim().min(2).max(150).optional(),
    code: z.string().trim().min(2).max(50).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    startDate: z.coerce.date().nullable().optional(),
    endDate: z.coerce.date().nullable().optional(),
    status: z.enum(["DRAFT", "ACTIVE", "COMPLETED", "ARCHIVED"]).optional(),
  }).refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  })
);

export const assignUsersValidator = zodValidator(
  z.object({
    userIds: z.array(z.string().uuid()).max(500),
  })
);
