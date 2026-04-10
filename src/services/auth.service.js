const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const config = require('../config');
const ApiError = require('../utils/ApiError');

const SALT_ROUNDS = 12;

/**
 * Register a new user and create their wallet.
 * @param {object} userData - { name, email, password }
 * @returns {object} Created user (without password) and wallet
 */
async function register({ name, email, password }) {
  // Check if email already exists
  const existingUser = await db('users').where({ email }).first();
  if (existingUser) {
    throw ApiError.conflict('An account with this email already exists');
  }

  // Hash password with bcrypt (12 rounds — adaptive cost, GPU resistant)
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  // Create user and wallet in a transaction for atomicity
  const result = await db.transaction(async (trx) => {
    const [user] = await trx('users')
      .insert({
        name,
        email,
        password: hashedPassword,
      })
      .returning(['id', 'name', 'email', 'created_at']);

    const [wallet] = await trx('wallets')
      .insert({
        user_id: user.id,
        balance: 0,
        currency: 'KES',
      })
      .returning(['id', 'balance', 'currency']);

    return { user, wallet };
  });

  return result;
}

/**
 * Authenticate a user and return a JWT token.
 * @param {object} credentials - { email, password }
 * @returns {object} User info and JWT token
 */
async function login({ email, password }) {
  const user = await db('users').where({ email }).first();

  if (!user) {
    // Use the same message to prevent email enumeration
    throw ApiError.unauthorized('Invalid email or password');
  }

  const isValidPassword = await bcrypt.compare(password, user.password);
  if (!isValidPassword) {
    throw ApiError.unauthorized('Invalid email or password');
  }

  // Fetch user's wallet
  const wallet = await db('wallets').where({ user_id: user.id }).first();

  // Generate JWT token
  const token = jwt.sign(
    { id: user.id, email: user.email },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
    },
    wallet: {
      id: wallet.id,
      balance: wallet.balance,
      currency: wallet.currency,
    },
    token,
  };
}

module.exports = { register, login };
