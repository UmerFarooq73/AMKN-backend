const Joi = require('joi');

export const consultantServiceQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const consultantServiceParamValidator = Joi.object({
  consultantServiceId: Joi.number().required(),
}).unknown();

export const consultantServicePayloadValidator = Joi.object({
  serviceId: Joi.number().required(),
  consultantId: Joi.number().required(),
})
  .unknown()
  .label('ConsultantService');
