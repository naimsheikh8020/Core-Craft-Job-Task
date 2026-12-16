
import { z } from "zod";
import zodValidator from "../utils/zodValidator.js";

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address")
  .max(255, "Email must contain at most 255 characters");

export const registerValidator = zodValidator(
  z.object({
    name: z
      .string()
      .trim()
      .min(2, "Name must contain at least 2 characters")
      .max(150, "Name must contain at most 150 characters"),
    email: emailSchema,
    password: z
      .string()
      .min(8, "Password must contain at least 8 characters"),
  })
);

export const loginValidator = zodValidator(
  z.object({
    email: emailSchema,
    password: z.string().min(1, "Password is required"),
  })
);
