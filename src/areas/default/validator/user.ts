const Joi = require('joi');

export const userQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const userParamValidator = Joi.object({
  consultantId: Joi.any().required(),
}).unknown();

export const userPayloadValidator = Joi.object({
  status: Joi.boolean().optional().allow(null),
  userName: Joi.string().allow(null).empty(''),
  password: Joi.string().required(),
  phoneNumber: Joi.string().allow(null).empty(''),
  firstName: Joi.string().required(),
  lastName: Joi.string().required(),
  roleId: Joi.number().optional().allow(null),
  isLogin: Joi.boolean().optional().allow(null),
  isNotification: Joi.boolean().optional().allow(null),
  lastLogin: Joi.string().required(),
})
  .unknown()
  .label('User');
export const userLoginPayloadValidator = Joi.object({
  email: Joi.string().required(),
  password: Joi.string().max(450).required(),
}).unknown();

export const userProfilePayloadValidator = Joi.object({
  email: Joi.string().required(),
  password: Joi.string().max(450).required(),
}).unknown();

export const deleteUserPayloadValidator = Joi.object({
  password: Joi.string().max(450).required(),
}).unknown();
