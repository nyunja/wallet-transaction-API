const rateLimit = require('express-rate-limit');
const config = require('../config');

/**
 * General rate limiter for all API endpoints.
 * Prevents DoS attacks and brute-force attempts.
 */
const generalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    status: 'error',
    statusCode: 429,
    message: 'Too many requests, please try again later',
    errors: [],
    timestamp: new Date().toISOString(),
    path: '',
  },
});

/**
 * Stricter rate limiter for authentication endpoints.
 * Prevents brute-force login attempts.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // 20 attempts per window
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    statusCode: 429,
    message: 'Too many authentication attempts, please try again in 15 minutes',
    errors: [],
    timestamp: new Date().toISOString(),
    path: '',
  },
});

/**
 * Stricter limiter for financial operations (deposits, transfers).
 */
const transactionLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 transactions per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    status: 'error',
    statusCode: 429,
    message: 'Too many transaction requests, please slow down',
    errors: [],
    timestamp: new Date().toISOString(),
    path: '',
  },
});

module.exports = { generalLimiter, authLimiter, transactionLimiter };
