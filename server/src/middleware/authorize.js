import { ApiError } from '../utils/ApiError.js';

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required', 'UNAUTHENTICATED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action', 'FORBIDDEN'));
    }
    return next();
  };
}

/**
 * Custom header check for state-changing cookie-authenticated requests (CSRF mitigation).
 * Browser forms cannot set X-Requested-With cross-origin without CORS preflight approval.
 */
export function requireCustomHeader(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }
  if (req.path === '/api/integrations/hl7/lab' || req.path === '/integrations/hl7/lab') {
    return next();
  }
  const hasHeader = req.headers['x-requested-with'] === 'XMLHttpRequest';
  if (!hasHeader && process.env.NODE_ENV === 'production') {
    return next(ApiError.forbidden('Missing required security header', 'CSRF_HEADER_REQUIRED'));
  }
  return next();
}
