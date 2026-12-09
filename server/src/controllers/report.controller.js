import * as reportService from '../services/report.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const getDashboard = asyncHandler(async (_req, res) => {
  const metrics = await reportService.getDashboardMetrics();
  return sendSuccess(res, metrics);
});

export const getReport = asyncHandler(async (req, res) => {
  const { type } = req.params;
  const format = req.query.format || 'json';
  const { title, rows, meta } = await reportService.generateReport(type, req.query, req);

  if (format === 'csv') {
    return reportService.streamCsv(res, `medicore-${type}-report.csv`, rows);
  }
  if (format === 'pdf') {
    return reportService.streamPdf(res, `medicore-${type}-report.pdf`, title, rows);
  }
  return sendPaginated(res, rows, meta, title);
});
