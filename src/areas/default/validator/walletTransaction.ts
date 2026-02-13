const Joi = require('joi');

export const walletTransactionQueryValidator = Joi.object({
  action: Joi.string().optional().allow(null).description('Action are enum [credit, debit]'),
  consultantId: Joi.number().optional().allow(null),
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const withdrawRequestQueryValidator = Joi.object({
  consultantId: Joi.number().optional().allow(null),
  status: Joi.string().optional().allow(null),
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const walletTransactionParamValidator = Joi.object({
  walletTransactionId: Joi.number().required(),
}).unknown();

export const walletTransactionPayloadValidator = Joi.object({
  action: Joi.string().required(),
  customerId: Joi.number().optional().allow(null),
  bookingId: Joi.number().optional().allow(null),
  consultantId: Joi.number().optional().allow(null),
  comment: Joi.string().allow(null).empty(''),
  status: Joi.string().allow(null).empty(''),
  amount: Joi.number().required(),
})
  .unknown()
  .label('WalletTransaction');
