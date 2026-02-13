const Joi = require('joi');

export const userLanguageQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const userLanguageParamValidator = Joi.object({
  userLanguageId: Joi.number().required(),
}).unknown();

export const userLanguagePayloadValidator = Joi.object({
  userId: Joi.number().required(),
  languageId: Joi.number().required(),
  level: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('UserLanguage');
