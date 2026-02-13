const Joi = require('joi');

export const notificationSenderQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const notificationSenderParamValidator = Joi.object({
  notificationSenderId: Joi.number().required(),
}).unknown();

export const notificationSenderPayloadValidator = Joi.object({
  notificationId: Joi.number().required(),
  customerId: Joi.number().optional().allow(null),
  consultantId: Joi.number().optional().allow(null),
  isRead: Joi.boolean().optional().allow(null),
})
  .unknown()
  .label('NotificationSender');
