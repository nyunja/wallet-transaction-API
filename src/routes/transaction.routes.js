const { Router } = require('express');
const transactionController = require('../controllers/transaction.controller');
const { authenticate } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');
const { transactionQuerySchema, transactionIdSchema } = require('../validators/transaction.validator');

const router = Router();

/**
 * @swagger
 * /api/v1/transactions:
 *   get:
 *     summary: List transactions with pagination, filtering, and sorting
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 20
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [createdAt, -createdAt, amount, -amount]
 *           default: -createdAt
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [deposit, transfer_in, transfer_out]
 *       - in: query
 *         name: walletId
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Paginated list of transactions
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/',
  authenticate,
  validate(transactionQuerySchema, 'query'),
  transactionController.listTransactions
);

/**
 * @swagger
 * /api/v1/transactions/{id}:
 *   get:
 *     summary: Get a single transaction by ID
 *     tags: [Transactions]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Transaction details
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Transaction not found
 */
router.get(
  '/:id',
  authenticate,
  validate(transactionIdSchema, 'params'),
  transactionController.getTransaction
);

module.exports = router;
