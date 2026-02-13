const Joi = require('joi');

export const roleQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const roleParamValidator = Joi.object({
  roleId: Joi.number().required(),
}).unknown();

export const rolePayloadValidator = Joi.object({
  title: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Role');
