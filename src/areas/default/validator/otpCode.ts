import { phoneNumberJoiObject } from '../../../constants';

const Joi = require('joi');

export const otpCodeQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const otpCodeParamValidator = Joi.object({
  otpCodeId: Joi.number().required(),
}).unknown();

export const otpCodePayloadValidator = Joi.object({
  phoneNumber: phoneNumberJoiObject.allow(null).empty(''),
  email: Joi.string().allow(null).empty(''),
  otpCode: Joi.string().allow(null).empty(''),
  expireAt: Joi.string().required(),
})
  .unknown()
  .label('OtpCode');
