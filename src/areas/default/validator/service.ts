const Joi = require('joi');

export const serviceQueryValidator = Joi.object({}).unknown();

export const serviceParamValidator = Joi.object({
  serviceId: Joi.number().required(),
}).unknown();

export const servicePayloadValidator = Joi.object({
  name: Joi.string().required(),
  level: Joi.number().optional().allow(null),
  parentId: Joi.number().optional().allow(null),
  icon: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Service');
