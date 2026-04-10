const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');
const ApiError = require('../utils/ApiError');

/**
 * Get a wallet by ID.
 * @param {number} walletId
 * @returns {object} Wallet with user info
 */
async function getWallet(walletId) {
  const wallet = await db('wallets')
    .select('wallets.*', 'users.name as owner_name', 'users.email as owner_email')
    .join('users', 'wallets.user_id', 'users.id')
    .where('wallets.id', walletId)
    .first();

  if (!wallet) {
    throw ApiError.notFound(`Wallet with ID ${walletId} not found`);
  }

  return wallet;
}

/**
 * Deposit funds into a wallet.
 * Uses SELECT FOR UPDATE to prevent race conditions on concurrent deposits.
 *
 * @param {number} walletId
 * @param {number} amount - Must be positive
 * @param {string} description - Optional description
 * @returns {object} Transaction record and updated wallet
 */
async function deposit(walletId, amount, description = 'Wallet deposit') {
  const result = await db.transaction(async (trx) => {
    // Lock the wallet row to prevent race conditions
    const wallet = await trx('wallets')
      .where({ id: walletId })
      .forUpdate()
      .first();

    if (!wallet) {
      throw ApiError.notFound(`Wallet with ID ${walletId} not found`);
    }

    const balanceBefore = parseFloat(wallet.balance);
    const balanceAfter = balanceBefore + parseFloat(amount);
    const referenceId = uuidv4();

    // Update wallet balance
    await trx('wallets')
      .where({ id: walletId })
      .update({
        balance: balanceAfter,
        updated_at: trx.fn.now(),
      });

    // Record the transaction
    const [transaction] = await trx('transactions')
      .insert({
        wallet_id: walletId,
        type: 'deposit',
        amount: parseFloat(amount),
        balance_before: balanceBefore,
        balance_after: balanceAfter,
        reference_id: referenceId,
        description,
      })
      .returning('*');

    return {
      transaction,
      wallet: {
        id: walletId,
        balance: balanceAfter.toFixed(2),
        currency: wallet.currency,
      },
    };
  });

  return result;
}

/**
 * Transfer funds between two wallets.
 * Uses SELECT FOR UPDATE on both wallets to prevent race conditions.
 * Creates paired transactions (transfer_out + transfer_in) with shared reference_id.
 *
 * @param {number} senderWalletId
 * @param {number} recipientWalletId
 * @param {number} amount - Must be positive
 * @param {string} description - Optional description
 * @returns {object} Both transactions and updated wallets
 */
async function transfer(senderWalletId, recipientWalletId, amount, description = 'Wallet transfer') {
  // Prevent self-transfer
  if (senderWalletId === recipientWalletId) {
    throw ApiError.badRequest('Cannot transfer to the same wallet');
  }

  const result = await db.transaction(async (trx) => {
    // Lock both wallets in consistent order (by ID) to prevent deadlocks
    const [firstId, secondId] = senderWalletId < recipientWalletId
      ? [senderWalletId, recipientWalletId]
      : [recipientWalletId, senderWalletId];

    const wallets = await trx('wallets')
      .whereIn('id', [firstId, secondId])
      .orderBy('id')
      .forUpdate();

    const senderWallet = wallets.find((w) => w.id === senderWalletId);
    const recipientWallet = wallets.find((w) => w.id === recipientWalletId);

    if (!senderWallet) {
      throw ApiError.notFound(`Sender wallet with ID ${senderWalletId} not found`);
    }

    if (!recipientWallet) {
      throw ApiError.notFound(`Recipient wallet with ID ${recipientWalletId} not found`);
    }

    const senderBalance = parseFloat(senderWallet.balance);
    const transferAmount = parseFloat(amount);

    // Business rule: sender must have sufficient balance
    if (senderBalance < transferAmount) {
      throw ApiError.unprocessable('Insufficient balance', [
        {
          field: 'amount',
          message: `Current balance is ${senderBalance.toFixed(2)}, cannot transfer ${transferAmount.toFixed(2)}`,
        },
      ]);
    }

    const senderBalanceAfter = senderBalance - transferAmount;
    const recipientBalanceBefore = parseFloat(recipientWallet.balance);
    const recipientBalanceAfter = recipientBalanceBefore + transferAmount;
    const referenceId = uuidv4(); // Shared reference links both sides

    // Update sender balance
    await trx('wallets')
      .where({ id: senderWalletId })
      .update({
        balance: senderBalanceAfter,
        updated_at: trx.fn.now(),
      });

    // Update recipient balance
    await trx('wallets')
      .where({ id: recipientWalletId })
      .update({
        balance: recipientBalanceAfter,
        updated_at: trx.fn.now(),
      });

    // Record sender's outgoing transaction
    const [senderTx] = await trx('transactions')
      .insert({
        wallet_id: senderWalletId,
        type: 'transfer_out',
        amount: transferAmount,
        balance_before: senderBalance,
        balance_after: senderBalanceAfter,
        reference_id: referenceId,
        recipient_wallet_id: recipientWalletId,
        description,
      })
      .returning('*');

    // Record recipient's incoming transaction
    const [recipientTx] = await trx('transactions')
      .insert({
        wallet_id: recipientWalletId,
        type: 'transfer_in',
        amount: transferAmount,
        balance_before: recipientBalanceBefore,
        balance_after: recipientBalanceAfter,
        reference_id: referenceId,
        recipient_wallet_id: senderWalletId,
        description,
      })
      .returning('*');

    return {
      senderTransaction: senderTx,
      recipientTransaction: recipientTx,
      senderWallet: {
        id: senderWalletId,
        balance: senderBalanceAfter.toFixed(2),
        currency: senderWallet.currency,
      },
      recipientWallet: {
        id: recipientWalletId,
        balance: recipientBalanceAfter.toFixed(2),
        currency: recipientWallet.currency,
      },
    };
  });

  return result;
}

module.exports = { getWallet, deposit, transfer };
