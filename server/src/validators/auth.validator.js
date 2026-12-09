import { z } from 'zod';

export const loginSchema = {
  body: z
    .object({
      email: z.string().trim().email('Valid email is required'),
      password: z.string().min(1, 'Password is required'),
    })
    .strict(),
};

export const forgotPasswordSchema = {
  body: z
    .object({
      email: z.string().trim().email('Valid email is required'),
    })
    .strict(),
};

export const resetPasswordSchema = {
  body: z
    .object({
      token: z.string().min(10, 'Valid reset token is required'),
      newPassword: z
        .string()
        .min(10, 'Password must be at least 10 characters')
        .regex(/[A-Z]/, 'Password must contain an uppercase letter')
        .regex(/[a-z]/, 'Password must contain a lowercase letter')
        .regex(/[0-9]/, 'Password must contain a number'),
    })
    .strict(),
};
