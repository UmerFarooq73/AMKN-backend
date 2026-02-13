import Joi from 'joi';

export const bannerQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
});

export const bannerParamValidator = Joi.object({
  bannerId: Joi.number().required(),
}).unknown();

export const bannerPayloadValidator = Joi.object({
  imageurl: Joi.string().required(),
  title: Joi.string().required(),
  language: Joi.string().allow(null),
})
  .unknown()
  .label('Banner');
