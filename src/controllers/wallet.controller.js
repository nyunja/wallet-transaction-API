const walletService = require('../services/wallet.service');
const { success } = require('../utils/response');
const { walletLinks } = require('../utils/hateoas');

/**
 * GET /api/v1/wallets/:id
 * Get wallet details including balance.
 */
async function getWallet(req, res, next) {
  try {
    const wallet = await walletService.getWallet(parseInt(req.params.id, 10));
    return success(res, {
      id: wallet.id,
      userId: wallet.user_id,
      ownerName: wallet.owner_name,
      balance: parseFloat(wallet.balance).toFixed(2),
      currency: wallet.currency,
      createdAt: wallet.created_at,
      updatedAt: wallet.updated_at,
      _links: walletLinks(wallet),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/wallets/:id/deposit
 * Deposit funds into a wallet.
 */
async function deposit(req, res, next) {
  try {
    const walletId = parseInt(req.params.id, 10);
    const { amount, description } = req.body;

    const result = await walletService.deposit(walletId, amount, description);

    return success(res, {
      message: 'Deposit successful',
      transaction: {
        id: result.transaction.id,
        type: result.transaction.type,
        amount: parseFloat(result.transaction.amount).toFixed(2),
        balanceBefore: parseFloat(result.transaction.balance_before).toFixed(2),
        balanceAfter: parseFloat(result.transaction.balance_after).toFixed(2),
        referenceId: result.transaction.reference_id,
        description: result.transaction.description,
        createdAt: result.transaction.created_at,
      },
      wallet: result.wallet,
      _links: walletLinks({ id: walletId }),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/v1/wallets/:id/transfer
 * Transfer funds from this wallet to another.
 */
async function transfer(req, res, next) {
  try {
    const senderWalletId = parseInt(req.params.id, 10);
    const { recipientWalletId, amount, description } = req.body;

    const result = await walletService.transfer(
      senderWalletId,
      recipientWalletId,
      amount,
      description
    );

    return success(res, {
      message: 'Transfer successful',
      transaction: {
        id: result.senderTransaction.id,
        type: result.senderTransaction.type,
        amount: parseFloat(result.senderTransaction.amount).toFixed(2),
        balanceBefore: parseFloat(result.senderTransaction.balance_before).toFixed(2),
        balanceAfter: parseFloat(result.senderTransaction.balance_after).toFixed(2),
        referenceId: result.senderTransaction.reference_id,
        recipientWalletId: result.senderTransaction.recipient_wallet_id,
        description: result.senderTransaction.description,
        createdAt: result.senderTransaction.created_at,
      },
      senderWallet: result.senderWallet,
      recipientWallet: result.recipientWallet,
      _links: {
        ...walletLinks({ id: senderWalletId }),
        recipientWallet: {
          href: `/api/v1/wallets/${recipientWalletId}`,
          method: 'GET',
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { getWallet, deposit, transfer };
