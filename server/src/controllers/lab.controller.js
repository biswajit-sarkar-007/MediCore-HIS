import * as labService from '../services/lab.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const listLabTests = asyncHandler(async (_req, res) => {
  const tests = await labService.listLabTests();
  return sendSuccess(res, tests);
});

export const createLabOrder = asyncHandler(async (req, res) => {
  const order = await labService.createLabOrder(req.body, req);
  return sendSuccess(res, order, 'Lab order created', 201);
});

export const listLabOrders = asyncHandler(async (req, res) => {
  const { data, meta } = await labService.listLabOrders(req.query, req.user);
  return sendPaginated(res, data, meta);
});

export const getLabOrder = asyncHandler(async (req, res) => {
  const order = await labService.getLabOrderById(req.params.id, req);
  return sendSuccess(res, order);
});

export const updateLabOrder = asyncHandler(async (req, res) => {
  const order = await labService.updateLabOrderStatus(req.params.id, req.body, req);
  return sendSuccess(res, order, 'Lab order updated');
});

export const submitLabResult = asyncHandler(async (req, res) => {
  const result = await labService.submitLabResult(req.body, req);
  return sendSuccess(res, result, 'Lab result submitted', 201);
});

export const attachResultFile = asyncHandler(async (req, res) => {
  const updated = await labService.attachResultFile(req.params.id, req.file, req);
  return sendSuccess(res, updated, 'Attachment uploaded');
});
