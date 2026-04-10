const authService = require('../services/auth.service');
const { success, created } = require('../utils/response');

/**
 * POST /api/v1/auth/register
 * Register a new user account with a wallet.
 */
async function register(req, res, next) {
  try {
    const { user, wallet } = await authService.register(req.body);
    return created(res, {
      user,
      wallet,
      _links: {
        login: { href: '/api/v1/auth/login', method: 'POST' },
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/auth/login
 * Authenticate and receive a JWT token.
 */
async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    return success(res, {
      ...result,
      _links: {
        wallet: { href: `/api/v1/wallets/${result.wallet.id}`, method: 'GET' },
        transactions: { href: '/api/v1/transactions', method: 'GET' },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login };
