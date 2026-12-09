import * as authService from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const login = asyncHandler(async (req, res) => {
  const { token, user } = await authService.login({
    email: req.body.email,
    password: req.body.password,
    req,
  });

  return sendSuccess(res, { token, user }, 'Login successful');
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout({ req });
  return sendSuccess(res, null, 'Logged out successfully');
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset({ email: req.body.email, req });
  return sendSuccess(res, result, result.message);
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword({
    token: req.body.token,
    newPassword: req.body.newPassword,
    req,
  });
  return sendSuccess(res, null, 'Password updated successfully');
});
