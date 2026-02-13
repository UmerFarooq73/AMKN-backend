const Joi = require('joi');

export const requestQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const requestParamValidator = Joi.object({
  customerId: Joi.number().required(),
}).unknown();

export const requestPayloadValidator = Joi.object({
  accountType: Joi.string().required(),
  userId: Joi.number().optional().allow(null),
  image: Joi.string().allow(null).empty(''),
  dob: Joi.date().optional().allow(null),
  countryCode: Joi.string().allow(null).empty(''),
  firebaseKey: Joi.string().allow(null).empty(''),
  interests: Joi.array().items(Joi.number()).allow(null).empty(),
})
  .unknown()
  .label('Customer');
