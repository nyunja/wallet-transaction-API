const db = require('../config/database');
const ApiError = require('../utils/ApiError');

/**
 * List transactions with pagination, filtering, and sorting.
 *
 * @param {object} options - Query options
 * @param {number} options.page - Page number (1-based)
 * @param {number} options.limit - Items per page
 * @param {string} options.sort - Sort field, prefix with - for descending
 * @param {string} options.type - Filter by transaction type
 * @param {number} options.walletId - Filter by wallet ID
 * @param {number} userId - Authenticated user's ID (for authorization)
 * @returns {object} { transactions, pagination }
 */
async function listTransactions(options, userId) {
  const page = parseInt(options.page, 10) || 1;
  const limit = parseInt(options.limit, 10) || 20;
  const { sort, type, walletId } = options;

  // Build base query — only show transactions belonging to the user's wallets
  let query = db('transactions')
    .join('wallets', 'transactions.wallet_id', 'wallets.id')
    .where('wallets.user_id', userId)
    .select('transactions.*');

  let countQuery = db('transactions')
    .join('wallets', 'transactions.wallet_id', 'wallets.id')
    .where('wallets.user_id', userId);

  // Apply type filter
  if (type) {
    query = query.where('transactions.type', type);
    countQuery = countQuery.where('transactions.type', type);
  }

  // Apply wallet filter
  if (walletId) {
    query = query.where('transactions.wallet_id', walletId);
    countQuery = countQuery.where('transactions.wallet_id', walletId);
  }

  // Get total count for pagination metadata
  const [{ count: totalItems }] = await countQuery.count('transactions.id as count');

  // Apply sorting
  const sortParam = sort || '-createdAt';
  const sortField = sortParam.startsWith('-') ? sortParam.substring(1) : sortParam;
  const sortDirection = sortParam.startsWith('-') ? 'desc' : 'asc';

  // Map sort field names to DB column names
  const sortColumnMap = {
    createdAt: 'transactions.created_at',
    amount: 'transactions.amount',
  };

  const sortColumn = sortColumnMap[sortField] || 'transactions.created_at';

  // Apply pagination
  const offset = (page - 1) * limit;

  const transactions = await query
    .orderBy(sortColumn, sortDirection)
    .limit(limit)
    .offset(offset);

  const totalPages = Math.ceil(parseInt(totalItems, 10) / limit);

  return {
    transactions,
    pagination: {
      page,
      limit,
      totalItems: parseInt(totalItems, 10),
      totalPages,
    },
  };
}

/**
 * Get a single transaction by ID.
 * Ensures the transaction belongs to the authenticated user.
 *
 * @param {number} transactionId
 * @param {number} userId - Authenticated user's ID
 * @returns {object} Transaction record
 */
async function getTransaction(transactionId, userId) {
  const transaction = await db('transactions')
    .join('wallets', 'transactions.wallet_id', 'wallets.id')
    .where('transactions.id', transactionId)
    .where('wallets.user_id', userId)
    .select('transactions.*')
    .first();

  if (!transaction) {
    throw ApiError.notFound(`Transaction with ID ${transactionId} not found`);
  }

  return transaction;
}

module.exports = { listTransactions, getTransaction };
