const ApiError = require('../utils/ApiError');
const { getAllowedOrigins } = require('../config/env');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// CSRF protection for cookie authentication. Browsers always send an Origin header
// on cross-site state-changing requests, so a request from a site that is neither
// an allowed frontend (CLIENT_URL) nor this server itself is rejected.
// Requests without an Origin header (curl, Postman, server-to-server) are not affected.
const originCheck = (req, res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.get('origin');
  if (!origin) return next();

  const normalized = origin.replace(/\/$/, '');
  const sameOrigin = (() => {
    try {
      return new URL(normalized).host === req.get('host');
    } catch {
      return false;
    }
  })();

  if (sameOrigin || getAllowedOrigins().includes(normalized)) return next();
  next(new ApiError(403, 'Request origin is not allowed'));
};

module.exports = { originCheck };
