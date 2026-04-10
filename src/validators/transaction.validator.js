const Joi = require('joi');

const transactionQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  sort: Joi.string()
    .valid('createdAt', '-createdAt', 'amount', '-amount')
    .default('-createdAt'),
  type: Joi.string()
    .valid('deposit', 'transfer_in', 'transfer_out')
    .optional(),
  walletId: Joi.number().integer().positive().optional(),
});

const transactionIdSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Transaction ID must be a number',
    'number.integer': 'Transaction ID must be an integer',
    'number.positive': 'Transaction ID must be positive',
    'any.required': 'Transaction ID is required',
  }),
});

module.exports = { transactionQuerySchema, transactionIdSchema };
