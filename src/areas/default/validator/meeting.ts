const Joi = require('joi');

export const meetingPayloadValidator = Joi.object({
  channelName: Joi.string().required(),
})
  .unknown()
  .label('Meeting');
