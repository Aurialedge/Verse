import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(8).max(128),
  displayName: z.string().trim().min(2).max(80),
});

export const loginSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
  rememberMe: z.boolean().optional().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email().max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16).max(256),
  newPassword: z.string().min(8).max(128),
});

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(80).optional(),
  handle: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9._-]+$/i, "Handle may contain letters, numbers, dots, underscores, and hyphens")
    .optional(),
  bio: z.string().max(400).optional(),
  primaryCraft: z
    .enum(["WRITER", "ILLUSTRATOR", "EDITOR", "SOLO_CREATOR"])
    .optional(),
  preferredTheme: z.enum(["dark", "light", "system"]).optional(),
  defaultCreationMode: z
    .enum(["CREATOR", "AI_ASSISTANCE", "LIMITED_AI"])
    .optional(),
  onboardingCompleted: z.boolean().optional(),
});

export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
