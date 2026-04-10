const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../utils/ApiError');

/**
 * JWT authentication middleware.
 * Extracts the Bearer token from the Authorization header,
 * verifies it, and attaches the decoded user to req.user.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(ApiError.unauthorized('Missing or invalid Authorization header. Expected: Bearer <token>'));
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, config.jwt.secret);
    req.user = {
      id: decoded.id,
      email: decoded.email,
    };
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(ApiError.unauthorized('Token has expired. Please login again.'));
    }
    return next(ApiError.unauthorized('Invalid token'));
  }
}

/**
 * Authorization middleware - ensures the user owns the wallet they're accessing.
 * Must be used AFTER authenticate middleware.
 */
function authorizeWalletOwner(req, res, next) {
  const db = require('../config/database');
  const walletId = parseInt(req.params.id, 10);

  if (isNaN(walletId)) {
    return next(ApiError.badRequest('Invalid wallet ID'));
  }

  db('wallets')
    .where({ id: walletId })
    .first()
    .then((wallet) => {
      if (!wallet) {
        return next(ApiError.notFound(`Wallet with ID ${walletId} not found`));
      }
      if (wallet.user_id !== req.user.id) {
        return next(ApiError.forbidden('You do not have permission to access this wallet'));
      }
      req.wallet = wallet;
      next();
    })
    .catch(next);
}

module.exports = { authenticate, authorizeWalletOwner };
