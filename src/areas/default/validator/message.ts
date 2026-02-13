const Joi = require('joi');

export const messageQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const messageParamValidator = Joi.object({
  messageId: Joi.number().required(),
}).unknown();

export const messagePayloadValidator = Joi.object({
  messageId: Joi.number().required(),
  senderId: Joi.number().required(),
  sessionId: Joi.number().required(),
  messageText: Joi.string().required(),
  type: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Message');
