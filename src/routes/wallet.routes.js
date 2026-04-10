const { Router } = require('express');
const walletController = require('../controllers/wallet.controller');
const { authenticate, authorizeWalletOwner } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { depositSchema, transferSchema, walletIdSchema } = require('../validators/wallet.validator');
const { transactionLimiter } = require('../middleware/rateLimiter.middleware');

const router = Router();

/**
 * @swagger
 * /api/v1/wallets/{id}:
 *   get:
 *     summary: Get wallet details and balance
 *     tags: [Wallets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: Wallet ID
 *     responses:
 *       200:
 *         description: Wallet details with balance
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - not your wallet
 *       404:
 *         description: Wallet not found
 */
router.get(
  '/:id',
  authenticate,
  validate(walletIdSchema, 'params'),
  authorizeWalletOwner,
  walletController.getWallet
);

/**
 * @swagger
 * /api/v1/wallets/{id}/deposit:
 *   post:
 *     summary: Deposit funds into a wallet
 *     tags: [Wallets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [amount]
 *             properties:
 *               amount:
 *                 type: number
 *                 example: 1000.00
 *               description:
 *                 type: string
 *                 example: Monthly salary deposit
 *     responses:
 *       200:
 *         description: Deposit successful
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 */
router.post(
  '/:id/deposit',
  authenticate,
  validate(walletIdSchema, 'params'),
  authorizeWalletOwner,
  transactionLimiter,
  validate(depositSchema),
  walletController.deposit
);

/**
 * @swagger
 * /api/v1/wallets/{id}/transfer:
 *   post:
 *     summary: Transfer funds to another wallet
 *     tags: [Wallets]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [recipientWalletId, amount]
 *             properties:
 *               recipientWalletId:
 *                 type: integer
 *                 example: 2
 *               amount:
 *                 type: number
 *                 example: 500.00
 *               description:
 *                 type: string
 *                 example: Payment for services
 *     responses:
 *       200:
 *         description: Transfer successful
 *       400:
 *         description: Validation error or self-transfer
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Sender or recipient wallet not found
 *       422:
 *         description: Insufficient balance
 */
router.post(
  '/:id/transfer',
  authenticate,
  validate(walletIdSchema, 'params'),
  authorizeWalletOwner,
  transactionLimiter,
  validate(transferSchema),
  walletController.transfer
);

module.exports = router;
