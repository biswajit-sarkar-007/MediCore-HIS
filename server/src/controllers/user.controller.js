import * as userService from '../services/user.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, { user: req.user }, 'OK');
});

export const listUsers = asyncHandler(async (req, res) => {
  const { data, meta } = await userService.listUsers(req.query);
  return sendPaginated(res, data, meta);
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req);
  return sendSuccess(res, user, 'User created successfully', 201);
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req);
  return sendSuccess(res, user, 'User updated successfully');
});
