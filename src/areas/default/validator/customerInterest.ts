const Joi = require('joi');

export const customerInterestQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const customerInterestParamValidator = Joi.object({
  customerInterestId: Joi.number().required(),
}).unknown();

export const customerInterestPayloadValidator = Joi.object({
  customerId: Joi.number().required(),
  serviceId: Joi.number().required(),
})
  .unknown()
  .label('CustomerInterest');
