const transactionService = require('../services/transaction.service');
const { success } = require('../utils/response');
const { transactionLinks, paginationLinks } = require('../utils/hateoas');

/**
 * GET /api/v1/transactions
 * List transactions with pagination, filtering, and sorting.
 */
async function listTransactions(req, res, next) {
  try {
    const { transactions, pagination } = await transactionService.listTransactions(
      req.query,
      req.user.id
    );

    // Format transactions with HATEOAS links
    const formattedTransactions = transactions.map((tx) => ({
      id: tx.id,
      walletId: tx.wallet_id,
      type: tx.type,
      amount: parseFloat(tx.amount).toFixed(2),
      balanceBefore: parseFloat(tx.balance_before).toFixed(2),
      balanceAfter: parseFloat(tx.balance_after).toFixed(2),
      referenceId: tx.reference_id,
      recipientWalletId: tx.recipient_wallet_id,
      description: tx.description,
      createdAt: tx.created_at,
      _links: transactionLinks(tx),
    }));

    return success(
      res,
      formattedTransactions,
      200,
      {
        pagination: {
          ...pagination,
          _links: paginationLinks('/api/v1/transactions', pagination, {
            ...(req.query.type && { type: req.query.type }),
            ...(req.query.walletId && { walletId: req.query.walletId }),
            ...(req.query.sort && { sort: req.query.sort }),
          }),
        },
      }
    );
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/v1/transactions/:id
 * Get a single transaction by ID.
 */
async function getTransaction(req, res, next) {
  try {
    const tx = await transactionService.getTransaction(
      parseInt(req.params.id, 10),
      req.user.id
    );

    return success(res, {
      id: tx.id,
      walletId: tx.wallet_id,
      type: tx.type,
      amount: parseFloat(tx.amount).toFixed(2),
      balanceBefore: parseFloat(tx.balance_before).toFixed(2),
      balanceAfter: parseFloat(tx.balance_after).toFixed(2),
      referenceId: tx.reference_id,
      recipientWalletId: tx.recipient_wallet_id,
      description: tx.description,
      createdAt: tx.created_at,
      _links: transactionLinks(tx),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTransactions, getTransaction };
