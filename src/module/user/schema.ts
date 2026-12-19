import { z } from "zod";

export const userSchema = z.object({
  id: z.coerce.number().int().positive(),
  username: z.string().min(2).max(64),
});

export const loginSchema = z.object({
  username: z.string().trim().min(2).max(64),
  password: z.string().min(1).max(1024),
});

export type User = z.infer<typeof userSchema>;
