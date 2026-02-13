const Joi = require('joi');

export const bookingStatusHistoryQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const bookingStatusHistoryParamValidator = Joi.object({
  bookingStatusHistoryId: Joi.number().required(),
}).unknown();

export const bookingStatusHistoryPayloadValidator = Joi.object({
  bookingId: Joi.number().optional().allow(null),
  comment: Joi.string().allow(null).empty(''),
  status: Joi.string().required(),
})
  .unknown()
  .label('BookingStatusHistory');
