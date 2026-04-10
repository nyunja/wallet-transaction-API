const Joi = require('joi');

const depositSchema = Joi.object({
  amount: Joi.number().positive().precision(2).max(1000000).required().messages({
    'number.base': 'Amount must be a number',
    'number.positive': 'Amount must be a positive number',
    'number.max': 'Single deposit cannot exceed 1,000,000',
    'any.required': 'Amount is required',
  }),
  description: Joi.string().trim().max(255).optional(),
});

const transferSchema = Joi.object({
  recipientWalletId: Joi.number().integer().positive().required().messages({
    'number.base': 'Recipient wallet ID must be a number',
    'number.integer': 'Recipient wallet ID must be an integer',
    'number.positive': 'Recipient wallet ID must be positive',
    'any.required': 'Recipient wallet ID is required',
  }),
  amount: Joi.number().positive().precision(2).max(1000000).required().messages({
    'number.base': 'Amount must be a number',
    'number.positive': 'Amount must be a positive number',
    'number.max': 'Single transfer cannot exceed 1,000,000',
    'any.required': 'Amount is required',
  }),
  description: Joi.string().trim().max(255).optional(),
});

const walletIdSchema = Joi.object({
  id: Joi.number().integer().positive().required().messages({
    'number.base': 'Wallet ID must be a number',
    'number.integer': 'Wallet ID must be an integer',
    'number.positive': 'Wallet ID must be positive',
    'any.required': 'Wallet ID is required',
  }),
});

module.exports = { depositSchema, transferSchema, walletIdSchema };
