import { z } from "zod";

export const createStaffSchema = z.object({
  email: z.email(),
  fullName: z.string().trim().min(2).max(100),
  password: z.string().min(8).max(128),
});

export const updateStaffSchema = z.object({
  fullName: z.string().trim().min(2).max(100).optional(),
  email: z.email().optional(),
});

export const setStaffRolesSchema = z.object({
  roleCodes: z.array(z.enum(["OWNER", "MANAGER", "CASHIER", "COOK", "DELIVERY"])).min(1),
});
