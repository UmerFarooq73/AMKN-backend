import Joi from 'joi';

export const phoneNumberJoiObject = Joi.string().pattern(/^\+?[0-9]\d{1,14}$/);

export const countryCodeJoiObject = Joi.string().pattern(/^\+[1-9]\d{0,3}$/);
