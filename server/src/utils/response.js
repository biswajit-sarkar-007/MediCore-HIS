export function sendSuccess(res, data = null, message = 'OK', statusCode = 200, meta = undefined) {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

export function sendPaginated(res, data, meta, message = 'OK') {
  return sendSuccess(res, data, message, 200, meta);
}
