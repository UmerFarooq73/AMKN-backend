import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { format } from 'date-fns';
import { BaseError, Op, Sequelize } from 'sequelize';
import { ConsultantEducation } from '../../../models/consultantEducation';
import { Language } from '../../../models/language';
import { User } from '../../../models/user';
import { Consultant, ConsultantWorkingHours } from './../../../models/consultant';
import { IBooking, IBookingAttachment, ICancelBooking, IPaymentBooking, IQueryBooking, IRescheduleBooking, ValidateSlotParams } from './../interface/booking';
import {
  bookingParamValidator,
  bookingPayloadValidator,
  bookingQueryValidator,
  cancelPayloadValidator,
  paymentPayloadValidator,
  reschedulePayloadValidator,
} from './../validator/booking';
import { createBookingStatusHistory } from './bookingStatusHistory';
//import { BookingStatusHistory } from './../../../models/bookingStatusHistory';
import axios from 'axios';
import { initializeApp } from 'firebase/app';
import { getDownloadURL, getStorage, ref, uploadBytes } from 'firebase/storage';
import { sequelize } from '../../../config/db';
import firebaseconfig from '../../../config/firebase';
import { Booking } from '../../../models/booking';
import { BookingAttachment } from '../../../models/bookingAttachment';
import { BookingPayment } from '../../../models/bookingPayment';
import { BookingReportAttachment } from '../../../models/BookingReportAttachment';
import { BookingStatusHistory } from '../../../models/bookingStatusHistory';
import { ConsultationConsultantRequirement } from '../../../models/consultationConsultantRequirement';
import { ConsultationRequest } from '../../../models/consultationRequest';
import { Customer } from '../../../models/customer';
import { Escrow } from '../../../models/escrow';
import { Rating } from '../../../models/rating';
import { SystemConfiguration } from '../../../models/systemConfiguration';
import { UserLanguage } from '../../../models/userLanguage';
import {
  sendConsultantCancelBookingEmail,
  sendConsultantCancelBookingEmailAr,
  sendConsultantNewBookingEmail,
  sendConsultantNewBookingEmailAr,
  sendConsultantRescheduleBookingEmail,
  sendConsultantRescheduleBookingEmailAr,
  sendCustomerCancelBookingEmail,
  sendCustomerCancelBookingEmailAr,
  sendCustomerNewBookingEmail,
  sendCustomerNewBookingEmailAr,
} from '../../../service/mail';
import { pushNotificationService } from '../../../service/pushNotification';
import { calculateBookingPrice } from '../../../util/calculateBookingPrice';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
import { convertToSaudiTime } from '../../../util/helper';
import { IRating } from './../interface/rating';
import { ratingPayloadValidator } from './../validator/rating';

require('firebase/storage');
const puppeteer = require('puppeteer');
const Joi = require('joi');

export const BookingRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryBooking;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (params.consultantId) {
          where.consultant_id = params.consultantId;
        }

        if (params.customerId) {
          where.customer_id = params.customerId;
        }
        if (params.industryName) {
          where.industryName = params.industryName;
        }

        if (params.status) {
          const statusArray = params.status.split(','); // Split comma-separated statuses
          where.status = { [Op.in]: statusArray };
        }

        if (params.startTime) {
          where.start_time = { [Op.gte]: new Date(params.startTime) };
        }

        if (params.endTime) {
          where.end_time = { [Op.lte]: new Date(params.endTime) };
        }

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.bookingId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }
        const sortOrder = params.sortOrder ? params.sortOrder : 'start_time'; // Default sort field
        const sortDirection = params.sortDirection === 'DESC' ? 'DESC' : 'ASC';
        // AAA
        const countQuery = Booking.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Booking.findAll({
          attributes: [
            [Sequelize.col('Booking.booking_id'), 'bookingId'],
            [Sequelize.col('Booking.increment_id'), 'incrementId'],
            [Sequelize.col('Booking.status'), 'status'],
            [Sequelize.col('Booking.customer_id'), 'customerId'],
            [Sequelize.col('Booking.consultant_id'), 'consultantId'],
            [Sequelize.col('Booking.customer_user_name'), 'customerUserName'],
            [Sequelize.col('Booking.consultant_user_name'), 'consultantUserName'],
            [Sequelize.col('Booking.customer_name'), 'customerName'],
            [Sequelize.col('Booking.consultant_name'), 'consultantName'],
            [Sequelize.col('Booking.consultant_fee'), 'consultantFee'],
            [Sequelize.col('Booking.vat'), 'vat'],
            [Sequelize.col('Booking.grand_total'), 'grandTotal'],
            [Sequelize.col('Booking.total_paid'), 'totalPaid'],
            [Sequelize.col('Booking.total_refunded'), 'totalRefunded'],
            [Sequelize.col('Booking.start_time'), 'startTime'],
            [Sequelize.col('Booking.end_time'), 'endTime'],
            [Sequelize.col('Booking.is_video'), 'isVideo'],
            [Sequelize.col('Booking.industry_name'), 'industryName'],
            [Sequelize.col('Booking.is_rescheduled'), 'isRescheduled'],
            [Sequelize.col('Booking.customer_user_id'), 'customerUserId'],
            [Sequelize.col('Booking.consultant_user_id'), 'consultantUserId'],
          ],
          where: where,
          include: [
            {
              model: Consultant,
              as: 'consultant',
              attributes: ['image', 'headLine'],
            },
            {
              model: Customer,
              as: 'customer',
              attributes: ['image'],
            },
          ],
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
          order: [[Sequelize.col(`Booking.${sortOrder}`), sortDirection]],
        });

        // resolve rows and count
        const [count, rows] = await Promise.all([countQuery, rowsQuery]);

        // Transform rows to plain objects
        const plainRows = rows.map((row) => row.get({ plain: true }));

        return h.response({
          results: plainRows,
          total: count,
          page: curPage,
          pageSize: pageSize,
          isError: false,
        });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'List of all Booking',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        query: bookingQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                bookingId: Joi.number().required(),
                incrementId: Joi.string().required(),
                status: Joi.string().required(),
                customerId: Joi.number().required(),
                consultantId: Joi.number().required(),
                consultantFee: Joi.number().required(),
                vat: Joi.number().required(),
                grandTotal: Joi.number().required(),
                totalPaid: Joi.number().required(),
                totalRefunded: Joi.number().allow(null).optional(),
                startTime: Joi.date().iso().required(),
                endTime: Joi.date().required(),
                isVideo: Joi.boolean().allow(null).optional(),
                bookingCount: Joi.number(),
                booking_1Count: Joi.number(),
                bookingLabel: Joi.string(),
              }).unknown(),
            ),
            total: Joi.number(),
            page: Joi.number(),
            pageSize: Joi.number(),
            isError: Joi.boolean(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/select',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryBooking;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.bookingId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Booking.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Booking.booking_id'), 'value'],
            [Sequelize.col('booking_id'), 'label'],
          ],
        });

        const plainRows = results.map((item) => item.get({ plain: true }));

        return h.response(plainRows);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'List of all Booking for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: bookingQueryValidator,
      },
      response: {
        status: {
          200: Joi.array().items(
            Joi.object({
              value: Joi.number(),
              label: Joi.string(),
            }),
          ),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBooking;

        const existingbooking = await Booking.findOne({
          where: {
            incrementId: payload.incrementId,
          },
        });
        if (existingbooking) {
          return h.response({ message: request.i18n.booking_already_exists, isError: true }).code(404);
        }

        const slotValidation = {
          consultantId: payload.consultantId,
          startTime: payload.startTime,
          endTime: payload.endTime,
        };

        const res = await validateSlot(slotValidation, h, request);

        if (res.statusCode !== 200) {
          const { message } = res.source as { message: string };
          return h.response({ isError: true, message }).code(res.statusCode);
        }

        payload.isVideo = payload.isVideo ?? false;
        payload.totalRefunded = payload.totalRefunded ?? 0.0;

        const booking = await Booking.create(payload);
        if (payload.discountAmount > 0) {
          await Customer.update(
            {
              isFirstBookingDiscountApplied: true,
            },
            {
              where: {
                customerId: payload.customerId,
              },
            },
          );
        }

        const bookingData = {
          bookingId: booking.bookingId,
          status: booking.status,
          comment: `Booking is created by consultee ${payload.discountAmount > 0 ? 'with discount' : ''}`,
        };
        const result = await createBookingStatusHistory(bookingData);

        const customerData = await User.findOne({
          where: {
            userId: payload.customerUserId,
          },
        });

        const consultantData = await User.findOne({
          where: {
            userId: payload.consultantUserId,
          },
        });

        const sessionsType = payload.isVideo ? 'Video' : 'Audio';

        if (consultantData?.email && customerData?.firstName) {
          pushNotificationService.notifyConsultant({
            consultantId: booking.consultantId,
            title: 'New Booking Alert 📅',
            body: `You have a new booking scheduled for ${convertToSaudiTime(booking.startTime, true)}. Check your schedule for details.`,
            titleAr: 'تنبيه حجز جديد 📅',
            bodyAr: `لديك حجز جديد مقرر بتاريخ ${convertToSaudiTime(booking.startTime, true)}  .تحقق من جدولك للتفاصيل`,
          });

          const saudiStartTime = convertToSaudiTime(payload.startTime);
          const saudiEndTime = convertToSaudiTime(payload.endTime);

          if (consultantData?.currentLanguage === 'ar') {
            sendConsultantNewBookingEmailAr(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
              sessionsType,
            );
          } else {
            sendConsultantNewBookingEmail(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
              sessionsType,
            );
          }
        }

        if (customerData?.email && consultantData?.firstName) {
          const saudiStartTime = convertToSaudiTime(payload.startTime);
          const saudiEndTime = convertToSaudiTime(payload.endTime);

          if (customerData?.currentLanguage === 'ar') {
            sendCustomerNewBookingEmailAr(
              customerData.email,
              `${customerData.firstName} ${customerData.lastName}`,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          } else {
            sendCustomerNewBookingEmail(
              customerData.email,
              `${customerData.firstName} ${customerData.lastName}`,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          }
        }

        return h.response({ isError: false, message: request.i18n.booking_created, data: booking.get({ plain: true }) }).code(201);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Add Booking',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        payload: bookingPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          400: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/{bookingId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const booking = await Booking.findOne({
          attributes: [
            [Sequelize.col('Booking.booking_id'), 'bookingId'],
            [Sequelize.col('Booking.increment_id'), 'incrementId'],
            [Sequelize.col('Booking.status'), 'status'],
            [Sequelize.col('Booking.customer_id'), 'customerId'],
            [Sequelize.col('Booking.consultant_id'), 'consultantId'],
            [Sequelize.col('Booking.customer_user_name'), 'customerUserName'],
            [Sequelize.col('Booking.consultant_user_name'), 'consultantUserName'],
            [Sequelize.col('Booking.customer_name'), 'customerName'],
            [Sequelize.col('Booking.consultant_name'), 'consultantName'],
            [Sequelize.col('Booking.consultant_fee'), 'consultantFee'],
            [Sequelize.col('Booking.vat'), 'vat'],
            [Sequelize.col('Booking.grand_total'), 'grandTotal'],
            [Sequelize.col('Booking.total_paid'), 'totalPaid'],
            [Sequelize.col('Booking.total_refunded'), 'totalRefunded'],
            [Sequelize.col('Booking.start_time'), 'startTime'],
            [Sequelize.col('Booking.end_time'), 'endTime'],
            [Sequelize.col('Booking.is_video'), 'isVideo'],
            [Sequelize.col('Booking.notes'), 'notes'],
            [Sequelize.col('Booking.industry_name'), 'industryName'],
            [Sequelize.col('Booking.created_at'), 'createdAt'],
            [Sequelize.col('Booking.is_rescheduled'), 'isRescheduled'],
            [Sequelize.col('Booking.customer_user_id'), 'customerUserId'],
            [Sequelize.col('Booking.consultant_user_id'), 'consultantUserId'],
          ],
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
          include: [
            {
              model: Rating,
              as: 'ratings',
              attributes: [
                [Sequelize.col('rating'), 'rating'],
                [Sequelize.col('comment'), 'comment'],
                [Sequelize.col('created_at'), 'ratingCreatedAt'],
              ],
            },
            {
              model: Consultant,
              as: 'consultant',
              attributes: [
                [Sequelize.col('head_line'), 'headLine'],
                [Sequelize.col('image'), 'image'],
              ],
              include: [
                {
                  model: ConsultantEducation,
                  as: 'educations',
                  attributes: [
                    [Sequelize.col('degree'), 'degree'],
                    [Sequelize.col('institution'), 'institution'],
                  ],
                },
                {
                  model: User,
                  as: 'user',
                  attributes: [[Sequelize.col('user_id'), 'userId']],
                  include: [
                    {
                      model: UserLanguage,
                      as: 'userLanguages',
                      attributes: ['userLanguageId', 'level'],
                      include: [
                        {
                          model: Language,
                          as: 'language',
                          attributes: ['title', 'languageId'],
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            {
              model: Customer,
              as: 'customer',
              attributes: [[Sequelize.col('image'), 'image']],
            },
            {
              model: BookingStatusHistory,
              as: 'bookingStatusHistories',
              attributes: [
                [Sequelize.col('status'), 'status'],
                [Sequelize.col('comment'), 'comment'],
                [Sequelize.col('created_at'), 'createdAt'],
              ],
            },
            {
              model: BookingPayment,
              as: 'payments',
              attributes: [
                [Sequelize.col('payment_method'), 'paymentMethod'],
                [Sequelize.col('amount'), 'amount'],
                [Sequelize.col('created_at'), 'createdAt'],
              ],
            },
            {
              model: BookingAttachment,
              as: 'attachments',
              attributes: [
                [Sequelize.col('filename'), 'filename'],
                [Sequelize.col('file_path'), 'filePath'],
                [Sequelize.col('mime_type'), 'mimeType'],
                [Sequelize.col('size'), 'size'],
              ],
            },
          ],
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        return h.response(booking.get({ plain: true }));
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant', 'admin'] }],
      },
      validate: {
        params: bookingParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            bookingId: Joi.number().required(),
            incrementId: Joi.string().required(),
            status: Joi.string().required(),
            customerId: Joi.number().required(),
            consultantId: Joi.number().required(),
            consultantFee: Joi.number().required(),
            vat: Joi.number().required(),
            grandTotal: Joi.number().required(),
            totalPaid: Joi.number().required(),
            totalRefunded: Joi.number().allow(null).optional(),
            startTime: Joi.date().iso().required(),
            endTime: Joi.date().required(),
            isVideo: Joi.boolean().allow(null).optional(),
          }).unknown(),
          404: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/{bookingId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBooking;

        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        await booking.update(payload);

        return h.response({ isError: false, message: request.i18n.booking_updated, data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingParamValidator,
        payload: bookingPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.string().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/detail/{bookingId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const booking = await Booking.findOne({
          attributes: [
            [Sequelize.col('Booking.booking_id'), 'bookingId'],
            [Sequelize.col('Booking.increment_id'), 'incrementId'],
            [Sequelize.col('Booking.status'), 'status'],
            [Sequelize.col('Booking.customer_id'), 'customerId'],
            [Sequelize.col('Booking.consultant_id'), 'consultantId'],
            [Sequelize.col('Booking.consultant_fee'), 'consultantFee'],
            [Sequelize.col('Booking.vat'), 'vat'],
            [Sequelize.col('Booking.grand_total'), 'grandTotal'],
            [Sequelize.col('Booking.total_paid'), 'totalPaid'],
            [Sequelize.col('Booking.total_refunded'), 'totalRefunded'],
            [Sequelize.col('Booking.start_time'), 'startTime'],
            [Sequelize.col('Booking.end_time'), 'endTime'],
            [Sequelize.col('Booking.is_video'), 'isVideo'],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "Booking".customer_id)'), 'CustomerLabel'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "Booking".consultant_id)'),
              'ConsultantLabel',
            ],
          ],
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
          include: [...include],
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        return h.response(booking.get({ plain: true }));
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            bookingId: Joi.number().required(),
            incrementId: Joi.string().required(),
            status: Joi.string().required(),
            customerId: Joi.number().required(),
            customerLabel: Joi.string().required(),
            consultantId: Joi.number().required(),
            consultantLabel: Joi.string().required(),
            consultantFee: Joi.number().required(),
            vat: Joi.number().required(),
            grandTotal: Joi.number().required(),
            totalPaid: Joi.number().required(),
            totalRefunded: Joi.number().allow(null).optional(),
            startTime: Joi.date().iso().required(),
            endTime: Joi.string().required(),
            isVideo: Joi.boolean().allow(null).optional(),
          }).unknown(),
          404: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/{bookingId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        await booking.destroy();

        return h.response({ isError: false, message: request.i18n.booking_deleted }).code(202);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Delete booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingParamValidator,
      },
      response: {
        status: {
          202: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          404: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/reschedule/{bookingId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IRescheduleBooking;

        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        if (booking.isRescheduled) {
          return h.response({ isError: true, message: 'Booking is already rescheduled' }).code(404);
        }

        const escrowConfigs = await SystemConfiguration.findAll({
          where: {
            configKey: ['reschedule_threshold_hours'],
          },
        });

        const getConfigValue = (key: string) => {
          const config = escrowConfigs.find((c) => c.configKey === key);
          return config ? parseInt(config.value, 10) : 0;
        };

        const rescheduleThreshold = getConfigValue('reschedule_threshold_hours');
        const currentTime = Date.now();

        const thresholdMs = rescheduleThreshold * 60 * 60 * 1000;
        const cutoffTime = currentTime + thresholdMs;

        if (cutoffTime > booking.startTime.getTime()) return h.response({ isError: true, message: 'Cancellation is not allowed within the threshold period' }).code(400);

        const slotValidation = {
          bookingId: booking.bookingId,
          consultantId: booking.consultantId,
          startTime: payload.startTime,
          endTime: payload.endTime,
        };

        const res = await validateSlot(slotValidation, h, request);

        if (res.statusCode !== 200) {
          const { message } = res.source as { message: string };
          //return h.response({ isError: true, message }).code(res.statusCode);

          return h.response({ isError: true, message }).code(404);
        }

        const prevTime = `${convertToSaudiTime(booking.startTime)} - ${convertToSaudiTime(booking.endTime)}`;
        await booking.update({
          startTime: payload.startTime,
          endTime: payload.endTime,
          isRescheduled: true,
        });

        const bookingData = {
          bookingId: booking.bookingId,
          status: booking.status,
          comment: `Booking is Rescheduled from ${booking.startTime} to ${payload.startTime}`,
        };
        await createBookingStatusHistory(bookingData);

        const customerData = await User.findOne({
          where: {
            userId: booking.customerUserId,
          },
        });

        const consultantData = await User.findOne({
          where: {
            userId: booking.consultantUserId,
          },
        });

        const sessionsType = booking.isVideo ? 'Video' : 'Audio';

        if (consultantData && consultantData.email && customerData?.firstName) {
          pushNotificationService.notifyConsultant({
            consultantId: booking.consultantId,
            title: 'Booking Rescheduled 🔄',
            body: `A booking has been rescheduled to ${convertToSaudiTime(booking.startTime, true)}. Check your updated schedule for details.`,
            titleAr: 'تم إعادة جدولة الحجز 🔄',
            bodyAr: ` تم إعادة جدولة حجزك إلى يوم  ${convertToSaudiTime(booking.startTime, true)}. تحقق من جدولك المحدث للتفاصيل `,
          });

          if (consultantData.currentLanguage === 'ar') {
            sendConsultantRescheduleBookingEmailAr(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              prevTime,
              `${convertToSaudiTime(booking.startTime, true)} - ${convertToSaudiTime(booking.endTime, true)}`,
              sessionsType,
            );
          } else {
            sendConsultantRescheduleBookingEmail(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              prevTime,
              `${convertToSaudiTime(booking.startTime, true)} - ${convertToSaudiTime(booking.endTime, true)}`,
              sessionsType,
            );
          }
        }

        return h.response({ isError: false, message: request.i18n.booking_updated, data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        params: bookingParamValidator,
        payload: reschedulePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().iso().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/cancel/{bookingId}',
    method: 'PUT',
    handler: async (request: Request | any, h: ResponseToolkit) => {
      try {
        const payload = request.payload as ICancelBooking;

        const booking = await Booking.findByPk(request.params.bookingId);

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        if (booking.status === 'canceled') {
          return h.response({ isError: true, message: 'Booking is already canceled' }).code(404);
        }

        const escrowConfigs = await SystemConfiguration.findAll({
          where: {
            configKey: ['cancelation_threshold_hours'],
          },
        });

        const getConfigValue = (key: string) => {
          const config = escrowConfigs.find((c) => c.configKey === key);
          return config ? parseInt(config.value, 10) : 0;
        };

        const cancelationThreshold = getConfigValue('cancelation_threshold_hours');
        const currentTime = Date.now();

        const thresholdMs = cancelationThreshold * 60 * 60 * 1000;
        const cutoffTime = currentTime + thresholdMs;

        if (cutoffTime > booking.startTime.getTime()) return h.response({ isError: true, message: 'Cancellation is not allowed within the threshold period' }).code(400);

        //      const bookingPayment = await BookingPayment.findOne({
        //        where: {
        //          bookingId: request.params.bookingId,
        //          paymentType: 'payment',
        //        }
        //      })

        //      if (!bookingPayment) {
        //        return h.response({ isError: true, message: 'Booking is not yet paid' }).code(404);
        //      }
        //
        //      //const transactionId = "ac200184-3f79-4393-b902-37e8b7517f9c";
        //
        //      const transactionId = bookingPayment.transactionId
        //
        //      try {
        //        const moyasarResponse: any = await refundPayment(transactionId);
        //
        //        const refundData = {
        //          bookingId: booking.bookingId,
        //          transactionId: transactionId,
        //          status: moyasarResponse.status,
        //          paymentMethod: `Moyassar`,
        //          amount: moyasarResponse.amount,
        //          currency: moyasarResponse.currency,
        //          sourceType: moyasarResponse.source.type,
        //          customerId: booking.customerId,
        //          sourceCompany: moyasarResponse.source.company,
        //          sourceName: moyasarResponse.source.name,
        //          paymentType: 'refund',
        //        };
        //
        //        await BookingPayment.create(refundData);
        //
        //      } catch (error: any) {
        //        return h.response({
        //          isError: true,
        //          message: error.message,
        //        }).code(400);
        //      }

        await booking.update({ status: 'canceled' });
        const bookingData = {
          bookingId: booking.bookingId,
          status: booking.status,
          comment: payload.comment,
        };
        await createBookingStatusHistory(bookingData);

        const customerData = await User.findOne({
          where: {
            userId: booking.customerUserId,
          },
        });

        const consultantData = await User.findOne({
          where: {
            userId: booking.consultantUserId,
          },
        });

        if (consultantData?.email && customerData?.firstName) {
          if (request.auth.credentials?.role?.title === 'customer') {
            pushNotificationService.notifyConsultant({
              consultantId: booking.consultantId,
              title: 'Booking Canceled ❌',
              body: `A session scheduled for ${convertToSaudiTime(booking.startTime, true)} has been canceled. Please check your schedule for updates.`,
              titleAr: 'تم إلغاء الحجز ❌',
              bodyAr: `تم إلغاء جلسة مقررة بتاريخ ${convertToSaudiTime(booking.startTime, true)}. يرجى التحقق من جدولك للتحديثات`,
            });
          }

          const saudiStartTime = convertToSaudiTime(booking.startTime);
          const saudiEndTime = convertToSaudiTime(booking.endTime);
          if (consultantData.currentLanguage === 'ar') {
            sendConsultantCancelBookingEmailAr(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          } else {
            sendConsultantCancelBookingEmail(
              consultantData.email,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${customerData.firstName} ${customerData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          }
        }

        if (customerData?.email && consultantData?.firstName) {
          if (request.auth.credentials?.role?.title === 'consultant') {
            pushNotificationService.notifyCustomer({
              customerId: booking.customerId,
              title: 'Booking Canceled ❌',
              body: `Your session scheduled for ${convertToSaudiTime(booking.startTime, true)} has been canceled by the consultant. Your fee will be refunded within 3-4 business days`,
              titleAr: 'تم إلغاء الحجز ❌',
              bodyAr: `تم إلغاء جلستك المقررة بتاريخ ${convertToSaudiTime(booking.startTime, true)} بواسطة المستشار. سيتم رد المبلغ خلال 3-4 أيام عمل`,
            });
          }
          const saudiStartTime = convertToSaudiTime(booking.startTime);
          const saudiEndTime = convertToSaudiTime(booking.endTime);

          if (consultantData?.currentLanguage === 'ar') {
            sendCustomerCancelBookingEmailAr(
              customerData.email,
              `${customerData.firstName} ${customerData.lastName}`,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          } else {
            sendCustomerCancelBookingEmail(
              customerData.email,
              `${customerData.firstName} ${customerData.lastName}`,
              `${consultantData.firstName} ${consultantData.lastName}`,
              `${saudiStartTime} - ${saudiEndTime}`,
            );
          }
        }

        return h.response({ isError: false, message: 'Booking canceled successfully', data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        params: bookingParamValidator,
        payload: cancelPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().iso().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/invoice/{bookingId}',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IPaymentBooking;

        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        const MOYASSAR_SECRET_KEY = process.env.MOYASSAR_SECRET_KEY;

        if (!MOYASSAR_SECRET_KEY) {
          return h.response({ isError: true, message: 'Missing MOYASSAR_SECRET_KEY' }).code(404);
        }

        const transactionId = payload.transactionId;

        const moyasarResponse = await getPaymentStatus(transactionId, h, request);

        const { statusCode, source } = moyasarResponse;

        if (statusCode !== 200) {
          booking.update({
            status: 'failed',
          });

          const { message } = source as { message: string };
          return h.response({ isError: true, message }).code(statusCode);
        }

        const { data } = source as any;

        const paymentData = {
          bookingId: booking.bookingId,
          transactionId: transactionId,
          status: data.status,
          paymentMethod: `Moyassar`,
          amount: data.amount / 100,
          currency: data.currency,
          sourceType: data.source.type,
          customerId: booking.customerId,
          sourceCompany: data.source.company,
          sourceName: data.source.name,
          paymentType: 'payment',
        };

        await BookingPayment.create(paymentData);

        const bookingData = {
          bookingId: booking.bookingId,
          status: 'confirmed',
          comment: `Payment added`,
        };
        await createBookingStatusHistory(bookingData);

        booking.update({
          status: 'confirmed',
          totalPaid: data.amount / 100,
        });

        return h.response({ isError: false, message: request.i18n.payment_updated, data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        payload: paymentPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().iso().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/download-invoice/{bookingId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const booking = await Booking.findByPk(request.params.bookingId);

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        const screenshot = await generateScreenshotFromHTML(booking, request.headers.locale);

        const app = initializeApp(firebaseconfig);

        // Convert the screenshot (Blob or File) to a format Firebase can handle
        const file = new Blob([screenshot], { type: 'image/png' });

        // Get a reference to Firebase Storage
        const storage = getStorage(app);
        // Create a reference to where the image will be uploaded
        const storageRef = ref(storage, 'invoice/booking-' + booking.incrementId + '.png'); // Change the path as needed
        // Upload the screenshot
        try {
          // Upload the file to Firebase Storage
          await uploadBytes(storageRef, file);

          // Get the download URL after the upload is complete
          const url = await getDownloadURL(storageRef);

          return h.response({ isError: false, message: 'inovice download successfully', data: booking, pdfUrl: url }).code(200);
        } catch (error) {
          return h.response({ isError: true, message: request.i18n.error_uploading_file }).code(400);
        }
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        params: bookingParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            pdfUrl: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().iso().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/rating/{bookingId}',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IRating;
        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        const createRating = {
          consultantId: booking.consultantId,
          bookingId: booking.bookingId,
          customerId: booking.customerId,
          rating: payload.rating,
          comment: payload.comment,
        };

        const rating = await Rating.create(createRating);

        return h.response({ isError: false, message: request.i18n.rating_created, data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        payload: ratingPayloadValidator,
        params: Joi.object({
          bookingId: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingId: Joi.number().required(),
              incrementId: Joi.string().required(),
              status: Joi.string().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              consultantFee: Joi.number().required(),
              vat: Joi.number().required(),
              grandTotal: Joi.number().required(),
              totalPaid: Joi.number().required(),
              totalRefunded: Joi.number().allow(null).optional(),
              startTime: Joi.date().iso().required(),
              endTime: Joi.date().iso().required(),
              isVideo: Joi.boolean().allow(null).optional(),
              bookingCount: Joi.number(),
              booking_1Count: Joi.number(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/attachment/{bookingId}',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBookingAttachment;

        const { notes, attachment } = request.payload as IBookingAttachment;
        let where: any = {};

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
            ...where,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        if (notes !== null && notes !== undefined) {
          await booking.update({ notes: notes });
        }
        if (attachment !== null && attachment !== undefined) {
          const createAttachments = payload.attachment.map((file) => ({
            bookingId: booking.bookingId,
            filename: file.filename,
            filePath: file.filePath,
            mimeType: file.mimeType,
            size: file.size ?? 0,
          }));

          await BookingAttachment.bulkCreate(createAttachments);
        }

        return h.response({ isError: false, message: request.i18n.attachment_created, data: booking.get({ plain: true }) });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: err.message,
            error: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        payload: Joi.object().unknown(),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/customConsultancy',
    method: 'POST',
    options: {
      description: 'Create a Custom Consultancy Request',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'admin'] }],
      },
      validate: {
        payload: Joi.object({
          startDate: Joi.date().iso().required(),
          endDate: Joi.date().iso().required().greater(Joi.ref('startDate')).messages({
            'date.greater': 'End date must be after start date',
          }),
          consultantRequirements: Joi.array()
            .items(
              Joi.object({
                industryId: Joi.number().integer().required(),
                serviceId: Joi.number().integer().required(),
              }).required(),
            )
            .min(1)
            .required(),
          description: Joi.string().max(1000).optional(),
        }),
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string().required(),
            isError: Joi.bool().required(),
            data: Joi.object({
              requestId: Joi.number().required(),
            }).optional(),
          }),
          400: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
      handler: async (request: Request, h: ResponseToolkit) => {
        const transaction = await sequelize.transaction();
        try {
          const { startDate, endDate, consultantRequirements, description } = request.payload as any;
          const { userId } = request.auth.credentials as { userId: number };

          const customer = await Customer.findOne({ where: { userId } });
          if (!customer) {
            return h
              .response({
                message: request.i18n.customer_not_found,
                isError: true,
              })
              .code(400);
          }

          const consultationRequest = await ConsultationRequest.create({ customerId: customer.customerId, startDate, endDate, description, status: 'pending' }, { transaction });

          await Promise.all(
            consultantRequirements.map((req: any) =>
              ConsultationConsultantRequirement.create(
                {
                  consultationRequestId: consultationRequest.requestId,
                  industryId: req.industryId,
                  serviceId: req.serviceId,
                },
                { transaction },
              ),
            ),
          );

          await transaction.commit();

          return h
            .response({
              message: request.i18n.custom_consultancy_submitted,
              isError: false,
              data: { requestId: consultationRequest.requestId },
            })
            .code(201);
        } catch (err: any) {
          await transaction.rollback();
          console.error('Custom Consultancy error:', err);

          return h
            .response({
              message: request.i18n.consultancy_request_error,
              isError: true,
              errorDetails: err.message,
            })
            .code(500);
        }
      },
    },
  },
  {
    path: '/booking/price-preview',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userId } = request.auth.credentials as { userId: number };
        const { consultantId } = request.payload as any;

        const customer = await Customer.findOne({ where: { userId } });
        if (!customer) {
          return h.response({ isError: true, message: request.i18n.customer_not_found }).code(404);
        }

        const consultant = await Consultant.findByPk(consultantId);
        if (!consultant) throw new Error(request.i18n.consultant_not_found);

        const consultantationFee = consultant.consultationFee as number;
        //const platformFee = consultant.platformFee as number;

        const platformFee = consultant.platformFee ? parseFloat(consultant.platformFee.toString()) : 0;

        const {
          consultationFee,
          consultantFee,
          platformFee: consultantPlatformFee,
          discountAmount,
          vat,
          total,
          discountApplied,
          discountPercentage,
        } = await calculateBookingPrice(customer.customerId as any, consultantationFee, platformFee, request as Request);

        return h.response({
          isError: false,
          message: request.i18n.price_calculated,
          data: {
            consultationFee,
            vat,
            discountAmount,
            discountApplied,
            discountPercentage,
            total,
            consultantPlatformFee,
            consultantFee,
          },
        });
      } catch (err: any) {
        return h.response({ isError: true, message: err.message }).code(500);
      }
    },
    options: {
      description: 'Preview booking price with VAT, discount, and platform fee',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'admin'] }],
      },
      validate: {
        payload: Joi.object({
          consultantId: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
        },
      },
    },
  },
  {
    path: '/booking/complete',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { bookingId } = request.payload as any;

        // Find the booking
        const booking = await Booking.findByPk(bookingId);
        if (!booking) {
          return h.response({ isError: true, message: request.i18n.booking_not_found }).code(404);
        }

        const transaction = await sequelize.transaction();

        await booking.update({ status: 'completed' }, { transaction });

        const existingEscrow = await Escrow.findOne({ where: { bookingId }, transaction });
        if (existingEscrow) {
          throw new Error('Escrow entry already exists for this booking.');
        }

        const escrowConfigs = await SystemConfiguration.findAll({
          where: {
            configKey: ['reporting_threshold_hours'],
          },
        });

        const getConfigValue = (key: string) => escrowConfigs.find((c) => c.configKey === key)?.value || '0';

        const delayHours = Number(getConfigValue('reporting_threshold_hours'));

        const releaseDate = new Date();
        releaseDate.setHours(releaseDate.getHours() + delayHours);

        await Escrow.create(
          {
            bookingId,
            onHold: true,
            reported: false,
            releaseDate,
          },
          { transaction },
        );

        await transaction.commit();
        return h.response({ isError: false, message: 'Booking marked as complete and escrow created' }).code(200);
      } catch (err: any) {
        return h.response({ isError: true, message: err.message }).code(500);
      }
    },
    options: {
      description: 'Mark booking as complete and create escrow entry',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant', 'admin'] }],
      },
      validate: {
        payload: Joi.object({
          bookingId: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
        },
      },
    },
  },
  {
    path: '/bookings/{bookingId}/report',
    method: 'PATCH',
    handler: async (request: Request, h: ResponseToolkit) => {
      const { bookingId } = request.params;
      const { comment, fileUrls }: { comment: string; fileUrls?: string[] } = request.payload as any;

      try {
        const booking = await Booking.findByPk(bookingId);
        if (!booking) {
          return h.response({ isError: true, message: request.i18n.booking_not_found }).code(404);
        }

        if (booking.status !== 'completed') {
          return h.response({ isError: true, message: request.i18n.booking_not_completed }).code(400);
        }
        const escrow = await Escrow.findOne({ where: { bookingId } });
        if (!escrow) {
          return h.response({ isError: true, message: request.i18n.escrow_not_found }).code(404);
        }

        if (escrow.reported) {
          return h.response({ isError: true, message: request.i18n.already_reported }).code(400);
        }

        if (!comment.length) {
          return h.response({
            isError: true,
            message: request.i18n.comment_empty,
          });
        }

        if (escrow.releaseDate) {
          const now = new Date();
          const releaseDate = new Date(escrow.releaseDate);

          if (releaseDate < now) {
            const hoursSinceRelease = (now.getTime() - releaseDate.getTime()) / (1000 * 60 * 60);
            if (hoursSinceRelease > 24) {
              return h
                .response({
                  isError: true,
                  message: request.i18n.reporting_window_expired,
                })
                .code(400);
            }
          }
        }

        // Use a transaction to ensure atomicity of all DB operations
        const result = await sequelize.transaction(async (t) => {
          // Mark escrow as reported
          await escrow.update({ reported: true }, { transaction: t });

          // Update booking status
          await Booking.update({ status: 'reported' }, { where: { bookingId }, transaction: t });

          // Add status history
          await BookingStatusHistory.create({ bookingId, comment, status: 'reported' }, { transaction: t });

          // Create report attachments if provided
          if (fileUrls && fileUrls.length > 0) {
            const attachmentPromises = fileUrls.map((fileUrl) => BookingReportAttachment.create({ bookingId, fileUrl }, { transaction: t }));
            await Promise.all(attachmentPromises);
          }

          return { success: true };
        });

        if (result && result.success) {
          return h
            .response({
              isError: false,
              message: request.i18n.booking_reported_success,
            })
            .code(200);
        } else {
          throw new Error('Unknown error occurred while reporting.');
        }
      } catch (err) {
        console.error('Error reporting booking:', err);
        return h
          .response({
            isError: true,
            message: request.i18n.internal_error,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Report a booking',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant', 'admin'] }],
      },
      validate: {
        params: Joi.object({
          bookingId: Joi.number().required(),
        }),
        payload: Joi.object({
          comment: Joi.string().allow(null).optional(),
          fileUrls: Joi.array().items(Joi.string()).allow(null).optional(),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          400: Joi.object().unknown(),
          404: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
  },
];

export async function validateSlot({ bookingId, consultantId, startTime, endTime }: ValidateSlotParams, h: ResponseToolkit, request: Request) {
  try {
    // Input Validation
    if (startTime >= endTime) {
      return h.response({ message: request.i18n.start_time_must_be_future }).code(400);
    }
    if (startTime < new Date()) {
      return h.response({ message: request.i18n.start_time_must_be_future }).code(400);
    }

    // Fetch Consultant
    const consultant = await Consultant.findOne({
      where: { consultantId },
    });

    if (!consultant) {
      return h.response({ message: request.i18n.consultant_not_found }).code(404);
    }
    // Check Working Day
    const dayName = format(startTime, 'EEEE'); // E.g., "Monday"

    if (!consultant.workingDays?.includes(dayName)) {
      return h.response({ message: `${request.i18n.consultant_not_available} ${dayName}.` }).code(400);
    }
    // Check for Overlapping Bookings
    const whereClause: any = {
      consultantId,
      [Op.or]: [
        {
          startTime: {
            [Op.lt]: endTime,
            [Op.gte]: startTime,
          },
        },
        {
          endTime: {
            [Op.gt]: startTime,
            [Op.lte]: endTime,
          },
        },
        {
          startTime: {
            [Op.lte]: startTime,
          },
          endTime: {
            [Op.gte]: endTime,
          },
        },
      ],
      status: { [Op.notIn]: ['canceled', 'failed'] },
    };

    // Exclude the current booking if updating
    if (bookingId) {
      whereClause.bookingId = { [Op.ne]: bookingId };
    }

    const overlappingBooking = await Booking.findOne({
      where: whereClause,
    });

    if (overlappingBooking) {
      return h.response({ message: request.i18n.time_slot_reserved }).code(409);
    }

    // Assume you have consultantId and the booking date (or day)
const dayOfWeek = startTime.toLocaleString('en-US', { weekday: 'long' }); // e.g., "Monday"

// Fetch the consultant's schedule for that day
const daySchedule = await ConsultantWorkingHours.findOne({
  where: { consultantId: consultant.consultantId, day: dayOfWeek }
});

if (daySchedule?.breakStartTime && daySchedule?.breakEndTime) {
  const breakStart = new Date(startTime);
  const breakEnd = new Date(startTime);

  const [breakStartHour, breakStartMinute] = daySchedule.breakStartTime.split(':').map(Number);
  const [breakEndHour, breakEndMinute] = daySchedule.breakEndTime.split(':').map(Number);

  breakStart.setHours(breakStartHour, breakStartMinute, 0, 0);
  breakEnd.setHours(breakEndHour, breakEndMinute, 0, 0);

  // Check for overlap with break time
  const overlapsWithBreak = startTime < breakEnd && endTime > breakStart;

  if (overlapsWithBreak) {
    return h.response({ message: 'The selected time slot overlaps with the consultant’s break time.' }).code(400);
  }
}

    // If all validations pass
    return h.response({ message: request.i18n.slot_available }).code(200);
  } catch (error) {
    console.error('Error validating slot:', error);
    return h.response({ message: request.i18n.internal_server_error }).code(500);
  }
}

export async function getPaymentStatus(paymentId: string, h: ResponseToolkit, request: Request) {
  try {
    const response = await axios.get(`https://api.moyasar.com/v1/payments/${paymentId}`, {
      auth: {
        username: process.env.MOYASSAR_SECRET_KEY ?? '',
        password: '',
      },
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Validate response status and data
    if (response.status !== 200 || !response.data) {
      return h.response({ isError: true, message: 'Failed to get payment status.' }).code(400);
    }

    //Check if payment is successful

    // if (response.data.status !== 'initiated') {
    //   return h.response({ isError: true, message: 'Payment is not yet successful.' }).code(400);
    // }

    if (response.data.status !== 'paid') {
      return h.response({ isError: true, message: 'Payment is not yet successful.' }).code(400);
    }

    return h
      .response({
        isError: false,
        message: request.i18n.payment_successful,
        data: response.data,
      })
      .code(200);
  } catch (error: unknown) {
    let errorMessage = 'An unexpected error occurred.';

    let errorCode = 500;
    if (axios.isAxiosError(error)) {
      // Handle Axios specific errors (e.g., network or API response issues)
      errorMessage = error.response?.data?.message || errorMessage;
      console.error('Moyassar error:', errorMessage);

      errorCode = error.response?.status ?? errorCode;
    } else if (error instanceof Error) {
      // Handle generic errors
      errorMessage = error.message;
      console.error('Error getting payment status:', errorMessage);
    }

    // Return a generic error message
    return h
      .response({
        isError: true,
        message: errorMessage,
      })
      .code(errorCode);
  }
}

export async function refundPayment(paymentId: string) {
  try {
    const response = await axios.post(`https://api.moyasar.com/v1/payments/${paymentId}/refund`, null, {
      auth: {
        username: process.env.MOYASSAR_SECRET_KEY ?? '',
        password: '',
      },
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  } catch (error: unknown) {
    let errorMessage = 'An unexpected error occurred.';
    if (axios.isAxiosError(error)) {
      errorMessage = error.response?.data?.message || errorMessage;
      throw new Error(errorMessage);
    } else if (error instanceof Error) {
      throw new Error();
    }
  }
}

export async function generateScreenshotFromHTML(booking: Booking, language: 'en' | 'ar' = 'en') {
  try {
    const browser = await puppeteer.launch({
      defaultViewport: {
        width: 1280,
        height: 720,
        deviceScaleFactor: 2,
      },
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
      executablePath: '/usr/bin/chromium-browser', // For Staging
      //executablePath: '/snap/bin/chromium', //for local
    });
    const page = await browser.newPage();

    try {
      const htmlContent = `<!DOCTYPE html>
<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${language === 'ar' ? 'فاتورة' : 'Invoice'}</title>
  <style>
    body {
      font-family: ${language === 'ar' ? "'Arial', 'Tahoma', sans-serif" : 'Arial, sans-serif'};
      line-height: 1.6;
      margin: 0;
      padding: 0;
      background-color: #f0f0f0;
    }
    .container {
      width: 100%;
      max-width: 414px;
      margin: 0 auto;
      background-color: white;
      box-shadow: 0 0 10px rgba(0,0,0,0.1);
      position: relative;
      overflow: hidden;
    }
    .content {
      padding: 20px;
      text-align: ${language === 'ar' ? 'right' : 'left'};
    }
    .aspect-ratio-box {
      padding-top: 177.78%;
      position: relative;
      overflow-y: auto;
    }
    .aspect-ratio-box-inside {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      padding-left: 5px;
      flex-direction: ${language === 'ar' ? 'row-reverse' : 'row'};
    }
    .logo {
      width: 150px;
      height: 50px;
      object-fit: contain;
      margin-top: -10px;
      margin-${language === 'ar' ? 'right' : 'left'}: -25px;
    }
    h1 {
      font-size: 24px;
      margin: 0;
      margin-${language === 'ar' ? 'left' : 'right'}: 10px;
    }
    .invoice-details {
      display: flex;
      justify-content: space-between;
      margin-bottom: 20px;
      font-size: 14px;
      flex-direction: ${language === 'ar' ? 'row-reverse' : 'row'};
    }
    .section {
      margin-bottom: 20px;
    }
    .section h2 {
      font-size: 16px;
      margin-bottom: 10px;
      border-bottom: 1px solid #ccc;
      padding-bottom: 5px;
    }
    .detail-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 5px;
      font-size: 14px;
      flex-direction: ${language === 'ar' ? 'row-reverse' : 'row'};
    }
    .detail-row span {
      max-width: 40%;
      word-wrap: break-word;
      overflow-wrap: break-word;
      white-space: normal;
    }
    .total {
      font-weight: bold;
    }
    .paid-stamp {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-30deg);
      font-size: 48px;
      color: rgba(0, 128, 0, 0.5);
      border: 5px solid rgba(0, 128, 0, 0.5);
      padding: 10px;
      border-radius: 10px;
      pointer-events: none;
      opacity: 0.5;
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="aspect-ratio-box">
      <div class="aspect-ratio-box-inside">
        <div class="content">
          <div class="header">
            <img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/invoice-logo-P36Q87uWrodbIJn0uveUc150Et2wTk.png" alt="${language === 'ar' ? 'شعار ProConsultant' : 'ProConsultant Logo'}" class="logo">
            <h1>${language === 'ar' ? 'فاتورة' : 'Invoice'}</h1>
          </div>
          <div class="invoice-details">
            <div>
              <strong>${language === 'ar' ? 'رقم الاستشارة' : 'Consultation ID'}</strong>
              <div>${booking.incrementId}</div>
            </div>
            <div>
              <strong>${language === 'ar' ? 'تاريخ ووقت' : 'Date & Time'}</strong>
              <div>${new Date(booking.createdAt).toLocaleString('en-US', {
                timeZone: 'Asia/Riyadh',
              })}</div>
            </div>
          </div>
          <div class="section">
            <h2>${language === 'ar' ? 'تفاصيل الاستشارة' : 'Consultation Detail'}</h2>
            <div class="detail-row">
              <span>${language === 'ar' ? 'المستشار' : 'Consultant'}</span>
              <span>${booking.consultantName}</span>
            </div>
            <div class="detail-row">
              <span>${language === 'ar' ? 'التاريخ' : 'Date'}</span>
              <span>${new Date(booking.startTime).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Riyadh' })}</span>
            </div>
            <div class="detail-row">
              <span>${language === 'ar' ? 'الوقت' : 'Time'}</span>
              <span>${new Date(booking.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' })} ${language === 'ar' ? 'إلى' : 'to'} ${new Date(booking.endTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Riyadh' })}</span>
            </div>
            <div class="detail-row">
              <span>${language === 'ar' ? 'الوسيلة' : 'Mode'}</span>
              <span>${booking.isVideo ? (language === 'ar' ? 'مكالمة فيديو' : 'Video Call') : language === 'ar' ? 'مكالمة صوتية' : 'Audio Call'}</span>
            </div>
          </div>
          <div class="section">
            <h2>${language === 'ar' ? 'تفاصيل الدفع' : 'Payment Detail'}</h2>
            <div class="detail-row">
              <span>${language === 'ar' ? 'رسوم الاستشارة' : 'Consultations Fee'}</span>
              <span>${language === 'ar' ? 'ريال' : 'SAR'} ${Number(booking.consultantFee) + (booking.platformFee ? Number(booking.platformFee) : 0)}</span>
            </div>
            ${
              booking.discountAmount && booking.discountAmount > 0
                ? `
              <div class="detail-row">
                <span>${language === 'ar' ? 'الخصم' : 'Discount'}</span>
                <span>${language === 'ar' ? 'ريال' : 'SAR'} -${booking?.discountAmount}</span>
              </div>
              `
                : ''
            }
            <div class="detail-row">
              <span>${language === 'ar' ? 'ضريبة القيمة المضافة' : 'VAT'}</span>
              <span>${language === 'ar' ? 'ريال' : 'SAR'} ${booking.vat}</span>
            </div>
            <div class="detail-row total">
              <span>${language === 'ar' ? 'الإجمالي' : 'Total'}</span>
              <span>${language === 'ar' ? 'ريال' : 'SAR'} ${booking.grandTotal}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    <div class="paid-stamp">PAID</div>
  </div>
</body>
</html>

`;

      await page.setContent(htmlContent, {
        waitUntil: ['networkidle0', 'domcontentloaded'],
      });

      await page.evaluate(
        () =>
          new Promise((resolve) => {
            const images = document.querySelectorAll('img');
            if (images.length === 0) resolve(true);
            let loadedImages = 0;
            images.forEach((img) => {
              if (img.complete) {
                loadedImages++;
                if (loadedImages === images.length) resolve(true);
              } else {
                img.addEventListener('load', () => {
                  loadedImages++;
                  if (loadedImages === images.length) resolve(true);
                });
                img.addEventListener('error', () => {
                  loadedImages++;
                  if (loadedImages === images.length) resolve(true);
                });
              }
            });
          }),
      );

      // Get the container element's position and dimensions
      const containerBox = await page.evaluate(() => {
        const container = document.querySelector('.container');
        if (!container) return null;
        const rect = container.getBoundingClientRect();
        return {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        };
      });

      if (!containerBox) {
        throw new Error('Container element not found');
      }

      // Calculate clip dimensions maintaining 16:9 ratio based on container width
      const clipWidth = containerBox.width;
      const clipHeight = (clipWidth * 16) / 9;

      // Center vertically
      const yOffset = (containerBox.height - clipHeight) / 2;

      // Take the screenshot with adjusted clip area
      const file = await page.screenshot({
        fullPage: false,
        clip: {
          x: containerBox.x,
          y: containerBox.y + yOffset,
          width: clipWidth,
          height: clipHeight,
        },
        quality: 100,
        type: 'jpeg',
      });

      return file;
    } catch (error: any) {
      console.error(`Error generating screenshot: ${error}`);
    } finally {
      // Close the browser
      await browser.close();
    }
  } catch (error: any) {
    console.error(`Error generating screenshot: ${error}`);
  }
}
