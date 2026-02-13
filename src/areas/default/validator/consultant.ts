const Joi = require('joi');

export const consultantQueryValidator = Joi.object({
  serviceIds: Joi.string().allow(null).empty(''),
  searchQuery: Joi.string().allow(null).empty(''),
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();

export const consultantParamValidator = Joi.object({
  consultantId: Joi.number().required(),
}).unknown();

export const consultantPayloadValidator = Joi.object({
  profession: Joi.string().allow(null).empty(''),
  description: Joi.string().allow(null).empty(''),
  education: Joi.string().allow(null).empty(''),
  userId: Joi.number().optional().allow(null),
  consultationFee: Joi.number().optional().allow(null),
  slotDuration: Joi.number().optional().allow(null),
  firebaseKey: Joi.string().allow(null).empty(''),
  startTime: Joi.string().allow(null).empty(''),
  endTime: Joi.string().allow(null).empty(''),
  breakStartTime: Joi.string().allow(null).empty(''),
  breakEndTime: Joi.string().allow(null).empty(''),
  workingDays: Joi.string().allow(null).empty(''),
  bankAccountName: Joi.string().allow(null).empty(''),
  accountTitle: Joi.string().allow(null).empty(''),
  accountNumber: Joi.string().allow(null).empty(''),
})
  .unknown()
  .label('Consultant');

export const topConsultantQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null),
  pageSize: Joi.number().optional().allow(null),
}).unknown();
