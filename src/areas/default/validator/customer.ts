import { countryCodeJoiObject, phoneNumberJoiObject } from '../../../constants';

const Joi = require('joi');

export const customerQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const customerParamValidator = Joi.object({
  customerId: Joi.number().required(),
}).unknown();

export const customerPayloadValidator = Joi.object({
  accountType: Joi.string().optional(),
  firstName: Joi.string().optional(),
  lastName: Joi.string().optional(),
  phoneNumber: phoneNumberJoiObject.optional().allow(null).empty(''),
  isNotification: Joi.boolean().optional(),
  image: Joi.string().optional().allow(null).empty(''),
  dob: Joi.date().optional().allow(null),
  country: Joi.string().optional().allow(null).empty(''),
  email: Joi.string().email().optional().allow(null).empty(''),
  firebaseKey: Joi.string().optional().allow(null).empty(''),
  interests: Joi.array().items(Joi.number()).optional().default([]),
  languages: Joi.array().items(Joi.number()).optional(),
  countryCode: countryCodeJoiObject.optional().allow(null).empty(''),
  currentLanguage: Joi.string().valid('ar', 'en').optional().allow(null).empty(''),
})
  .unknown()
  .label('Customer');
