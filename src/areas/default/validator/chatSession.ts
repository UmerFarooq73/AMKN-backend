const Joi = require('joi');

export const chatSessionQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const chatSessionParamValidator = Joi.object({
  chatSessionId: Joi.number().required(),
}).unknown();

export const chatSessionPayloadValidator = Joi.object({
  customerId: Joi.number().required(),
  consultantId: Joi.number().required(),
  startedAt: Joi.string().required(),
  endedAt: Joi.string().required(),
})
  .unknown()
  .label('ChatSession');
