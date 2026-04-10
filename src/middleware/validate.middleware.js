const ApiError = require('../utils/ApiError');

/**
 * Validation middleware factory.
 * Takes a Joi schema and returns middleware that validates
 * the request body, query, or params against that schema.
 *
 * @param {import('joi').ObjectSchema} schema - Joi validation schema
 * @param {string} source - Request property to validate: 'body', 'query', 'params'
 * @returns {Function} Express middleware
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false, // Return all errors, not just the first
      stripUnknown: true, // Remove unknown fields
      allowUnknown: false,
    });

    if (error) {
      const errors = error.details.map((detail) => ({
        field: detail.path.join('.'),
        message: detail.message.replace(/"/g, ''),
      }));

      return next(ApiError.badRequest('Validation failed', errors));
    }

    // Replace source with validated and sanitized value
    req[source] = value;
    next();
  };
}

module.exports = validate;
