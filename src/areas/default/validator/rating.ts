const Joi = require('joi');

export const ratingQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const ratingParamValidator = Joi.object({
  ratingId: Joi.number().required(),
}).unknown();

export const ratingPayloadValidator = Joi.object({
  rating: Joi.number().required(),
  comment: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Rating');
