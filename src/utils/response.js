/**
 * Standard API response helpers for consistent response envelopes.
 */

/**
 * Send a success response
 * @param {import('express').Response} res
 * @param {object} data - Response payload
 * @param {number} statusCode - HTTP status code (default: 200)
 * @param {object} meta - Additional metadata (pagination, etc.)
 */
function success(res, data, statusCode = 200, meta = {}) {
  const response = {
    status: 'success',
    data,
  };

  if (meta.pagination) {
    response.pagination = meta.pagination;
  }

  return res.status(statusCode).json(response);
}

/**
 * Send a created response (201)
 * @param {import('express').Response} res
 * @param {object} data - Created resource
 */
function created(res, data) {
  return success(res, data, 201);
}

/**
 * Send an error response
 * @param {import('express').Response} res
 * @param {number} statusCode
 * @param {string} message
 * @param {Array} errors - Validation error details
 * @param {string} path - Request path
 */
function error(res, statusCode, message, errors = [], path = '') {
  return res.status(statusCode).json({
    status: 'error',
    statusCode,
    message,
    errors,
    timestamp: new Date().toISOString(),
    path,
  });
}

module.exports = { success, created, error };
