const ApiError = require('../utils/ApiError');
const { error: errorResponse } = require('../utils/response');
const config = require('../config');

/**
 * Global error handler middleware.
 * Catches all errors and returns a consistent error envelope.
 *
 * OWASP compliant: never exposes stack traces or internal details in production.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // Log the error for debugging
  if (config.env !== 'test') {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
    if (config.env === 'development') {
      console.error(err.stack);
    }
  }

  // Handle known operational errors (ApiError)
  if (err instanceof ApiError) {
    return errorResponse(res, err.statusCode, err.message, err.errors, req.originalUrl);
  }

  // Handle Knex/PostgreSQL specific errors
  if (err.code === '23505') {
    // Unique constraint violation
    return errorResponse(res, 409, 'A record with this value already exists', [], req.originalUrl);
  }

  if (err.code === '23503') {
    // Foreign key violation
    return errorResponse(res, 400, 'Referenced resource does not exist', [], req.originalUrl);
  }

  // Handle JSON parse errors
  if (err.type === 'entity.parse.failed') {
    return errorResponse(res, 400, 'Invalid JSON in request body', [], req.originalUrl);
  }

  // Default: Internal server error
  // Never expose internal details in production
  const message =
    config.env === 'development' ? err.message : 'An unexpected error occurred';

  return errorResponse(res, 500, message, [], req.originalUrl);
}

module.exports = errorHandler;
