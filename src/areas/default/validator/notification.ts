const Joi = require('joi');

export const notificationQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
  customerId: Joi.number().optional().allow(null),
  consultantId: Joi.number().optional().allow(null),
}).unknown();

export const notificationParamValidator = Joi.object({
  notificationId: Joi.number().required(),
}).unknown();

export const notificationPayloadValidator = Joi.object({
  title: Joi.string().allow(null).empty(''),
  body: Joi.string().allow(null).empty(''),
  imgUrl: Joi.string().allow(null).empty(''),
  icon: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Notification');
