export class ApiError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, code = 'VALIDATION_ERROR', details = []) {
    return new ApiError(400, code, message, details);
  }

  static unauthorized(message = 'Authentication required', code = 'UNAUTHENTICATED') {
    return new ApiError(401, code, message);
  }

  static forbidden(message = 'Insufficient permissions', code = 'FORBIDDEN') {
    return new ApiError(403, code, message);
  }

  static notFound(message = 'Resource not found', code = 'NOT_FOUND') {
    return new ApiError(404, code, message);
  }

  static conflict(message, code = 'CONFLICT', details = []) {
    return new ApiError(409, code, message, details);
  }

  static unprocessable(message, code = 'UNPROCESSABLE_ENTITY', details = []) {
    return new ApiError(422, code, message, details);
  }

  static locked(message = 'Account temporarily locked', code = 'ACCOUNT_LOCKED') {
    return new ApiError(423, code, message);
  }
}
