const Joi = require('joi');

export const languageQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const languageParamValidator = Joi.object({
  languageId: Joi.number().required(),
}).unknown();

export const languagePayloadValidator = Joi.object({
  title: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Language');
