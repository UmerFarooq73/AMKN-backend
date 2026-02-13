const Joi = require('joi');

export const bookingQueryValidator = Joi.object({
  page: Joi.number().optional().allow(null).description('The page number for pagination, starting from 0'),
  pageSize: Joi.number().optional().allow(null).description('The number of items to fetch per page (default: 20, max: 1000)'),
  consultantId: Joi.number().optional().description('The ID of the consultant to filter bookings by'),
  customerId: Joi.number().optional().description('The ID of the customer to filter bookings by'),
  industryName: Joi.string().optional().description('The name of the industry to filter bookings by'),
  status: Joi.string().optional().description('Comma-separated status values to filter bookings (e.g., "confirmed,canceled,reported,completed")'),
  startTime: Joi.date().optional().description('Filter bookings starting from this time (ISO 8601 format)'),
  endTime: Joi.date().optional().description('Filter bookings ending before this time (ISO 8601 format)'),
}).unknown();

export const bookingParamValidator = Joi.object({
  bookingId: Joi.number().required(),
}).unknown();

export const cancelPayloadValidator = Joi.object({
  comment: Joi.string().required(),
}).unknown();

export const bookingPayloadValidator = Joi.object({
  incrementId: Joi.string().required(),
  status: Joi.string().required(),
  customerId: Joi.number().required(),
  customerUserName: Joi.string().required(),
  consultantUserName: Joi.string().required(),
  customerUserId: Joi.number().required(),
  consultantUserId: Joi.number().required(),
  platformFee: Joi.number().required(),
  consultantId: Joi.number().required(),
  consultantFee: Joi.number().required(),
  vat: Joi.number().required(),
  grandTotal: Joi.number().required(),
  totalPaid: Joi.number().required(),
  totalRefunded: Joi.number().optional().allow(null),
  startTime: Joi.date().required(),
  endTime: Joi.date().required(),
  isVideo: Joi.boolean().optional().allow(null),
})
  .unknown()
  .label('Booking');

export const reschedulePayloadValidator = Joi.object({
  startTime: Joi.date().required(),
  endTime: Joi.date().required(),
})
  .unknown()
  .label('Booking');

export const paymentPayloadValidator = Joi.object({
  transactionId: Joi.string().required(),
})
  .unknown()
  .label('Booking');

export const attachmentFilesPayloadValidator = Joi.object({
  filename: Joi.string().required().label('Filename'),
  filePath: Joi.string().required().label('File Path'),
  mimeType: Joi.string(),
  size: Joi.number()
    .positive()
    .max(10 * 1024 * 1024) // Example: max 10MB
    .optional()
    .label('File Size (bytes)'),
})
  // Remove .unknown() if you want to disallow extra fields
  .label('Attachment File');

// Define the main attachment payload validator
export const attachmentPayloadValidator = Joi.object({
  notes: Joi.string().optional().allow(null).label('Notes'),
  attachment: Joi.array().items(attachmentFilesPayloadValidator).label('Attachment'),
})
  // Remove .unknown() if you want to disallow extra fields
  .label('Booking');
