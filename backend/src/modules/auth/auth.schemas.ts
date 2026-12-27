import { z } from "zod";

export const customerRegisterSchema = z.object({
  email: z.email(),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
  phone: z.string().trim().max(32).optional(),
});

export const customerLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});

export const customerOtpVerifySchema = z.object({
  email: z.email(),
  code: z.string().regex(/^\d{6}$/),
  purpose: z.enum(["register", "login"]),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(32).optional(),
});

export const staffLoginSchema = z.object({
  email: z.email(),
  password: z.string().min(8).max(128),
});
