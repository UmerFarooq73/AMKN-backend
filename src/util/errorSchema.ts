// errorSchemas.ts
import Joi from 'joi';

export const ValidationErrorResponseSchema = Joi.object({
  message: Joi.string().required(),
  isError: Joi.bool().required(),
  statusCode: Joi.number().optional(),
  validation: Joi.array()
    .items(
      Joi.object({
        message: Joi.string().required(),
        path: Joi.array().items(Joi.alternatives().try(Joi.string(), Joi.number()).required()),
        type: Joi.string().required(),
        context: Joi.object().required(),
      }),
    )
    .optional(),
  errorDetails: Joi.any().optional(),
});

export const GeneralErrorResponsseSchema = Joi.object({
  message: Joi.string().required(),
  isError: Joi.bool().required(),
  statusCode: Joi.number().required(),
  validation: Joi.array()
    .items(
      Joi.object({
        message: Joi.string().required(),
        path: Joi.array().items(Joi.string().required()),
        type: Joi.string().required(),
        context: Joi.object().required(),
      }),
    )
    .required(),
});
