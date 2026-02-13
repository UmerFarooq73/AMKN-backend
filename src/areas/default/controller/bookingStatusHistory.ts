import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IBookingStatusHistory, IQueryBookingStatusHistory } from './../interface/bookingStatusHistory';
import { bookingStatusHistoryQueryValidator, bookingStatusHistoryPayloadValidator, bookingStatusHistoryParamValidator } from './../validator/bookingStatusHistory';

import sanitizeInput from './../../../util/sanitizeInput';
import { BookingStatusHistory } from './../../../models/bookingStatusHistory';

const Joi = require('joi');
export const BookingStatusHistoryRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryBookingStatusHistory;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.bookingStatusHistoryId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = BookingStatusHistory.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = BookingStatusHistory.findAll({
          attributes: [
            [Sequelize.col('BookingStatusHistory.booking_status_history_id'), 'bookingStatusHistoryId'],
            [Sequelize.col('BookingStatusHistory.booking_id'), 'bookingId'],
            [
              Sequelize.literal(`CAST((SELECT "booking".booking_id FROM bookings as "booking" WHERE "booking".booking_id = "BookingStatusHistory".booking_id) AS VARCHAR)`),
              'bookingLabel',
            ],
            [Sequelize.col('BookingStatusHistory.comment'), 'comment'],
            [Sequelize.col('BookingStatusHistory.status'), 'status'],
            [Sequelize.literal('CAST("BookingStatusHistory".booking_status_history_id AS VARCHAR)'), 'bookingStatusHistoryLabel'],
          ],
          where: where,
          include: [...include],
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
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
      description: 'List of all BookingStatusHistory',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: bookingStatusHistoryQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                bookingStatusHistoryId: Joi.number().required(),
                bookingId: Joi.number().allow(null).optional(),
                bookingLabel: Joi.string().allow(null).optional(),
                comment: Joi.string().allow(null).empty('').optional(),
                status: Joi.string().required(),
                bookingStatusHistoryLabel: Joi.string(),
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
        const params = request.query as IQueryBookingStatusHistory;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.bookingStatusHistoryId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await BookingStatusHistory.findAll({
          where: where,
          attributes: [
            [Sequelize.col('BookingStatusHistory.booking_status_history_id'), 'value'],
            [Sequelize.col('booking_status_history_id'), 'label'],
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
      description: 'List of all BookingStatusHistory for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: bookingStatusHistoryQueryValidator,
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
        const payload = request.payload as IBookingStatusHistory;

        const bookingStatusHistory = await BookingStatusHistory.create(payload);

        return h.response({ isError: false, message: 'BookingStatusHistory has been created successfully.', data: bookingStatusHistory.get({ plain: true }) }).code(201);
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
      description: 'Add BookingStatusHistory',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: bookingStatusHistoryPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingStatusHistoryId: Joi.number().required(),
              bookingId: Joi.number().allow(null).optional(),
              comment: Joi.string().allow(null).empty('').optional(),
              status: Joi.string().required(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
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
    path: '/{bookingStatusHistoryId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const bookingStatusHistory = await BookingStatusHistory.findOne({
          attributes: [
            [Sequelize.col('BookingStatusHistory.booking_status_history_id'), 'bookingStatusHistoryId'],
            [Sequelize.col('BookingStatusHistory.comment'), 'comment'],
            [Sequelize.col('BookingStatusHistory.booking_id'), 'bookingId'],
            [Sequelize.col('BookingStatusHistory.status'), 'status'],
          ],
          where: {
            bookingStatusHistoryId: request.params.bookingStatusHistoryId,
            ...where,
          },
        });

        if (!bookingStatusHistory) {
          return h.response({ isError: true, message: 'Invalid bookingStatusHistory ID' }).code(404);
        }

        return h.response(bookingStatusHistory.get({ plain: true }));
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
      description: 'Get bookingStatusHistory By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingStatusHistoryParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            bookingStatusHistoryId: Joi.number().required(),
            bookingId: Joi.number().allow(null).optional(),
            comment: Joi.string().allow(null).empty('').optional(),
            status: Joi.string().required(),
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
    path: '/{bookingStatusHistoryId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBookingStatusHistory;

        let where: any = {};

        const bookingStatusHistory = await BookingStatusHistory.findOne({
          where: {
            bookingStatusHistoryId: request.params.bookingStatusHistoryId,
            ...where,
          },
        });

        if (!bookingStatusHistory) {
          return h.response({ isError: true, message: 'Looks invalid bookingStatusHistory ID' }).code(404);
        }

        await bookingStatusHistory.update(payload);

        return h.response({ isError: false, message: 'BookingStatusHistory updated successfully', data: bookingStatusHistory.get({ plain: true }) });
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
      description: 'Update BookingStatusHistory By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingStatusHistoryParamValidator,
        payload: bookingStatusHistoryPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              bookingStatusHistoryId: Joi.number().required(),
              bookingId: Joi.number().allow(null).optional(),
              comment: Joi.string().allow(null).empty('').optional(),
              status: Joi.string().required(),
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
    path: '/detail/{bookingStatusHistoryId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const bookingStatusHistory = await BookingStatusHistory.findOne({
          attributes: [
            [Sequelize.col('BookingStatusHistory.booking_status_history_id'), 'bookingStatusHistoryId'],
            [Sequelize.col('BookingStatusHistory.booking_id'), 'bookingId'],
            [Sequelize.col('BookingStatusHistory.comment'), 'comment'],
            [Sequelize.col('BookingStatusHistory.status'), 'status'],
            [Sequelize.literal('(SELECT "booking".booking_id FROM bookings as "booking" WHERE "booking".booking_id = "BookingStatusHistory".booking_id)'), 'BookingLabel'],
          ],
          where: {
            bookingStatusHistoryId: request.params.bookingStatusHistoryId,
            ...where,
          },
          include: [...include],
        });

        if (!bookingStatusHistory) {
          return h.response({ isError: true, message: 'Invalid bookingStatusHistory ID' }).code(404);
        }

        return h.response(bookingStatusHistory.get({ plain: true }));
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
      description: 'Get bookingStatusHistory By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingStatusHistoryParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            bookingStatusHistoryId: Joi.number().required(),
            bookingId: Joi.number().allow(null).optional(),
            bookingLabel: Joi.string().allow(null).optional(),
            comment: Joi.string().allow(null).empty('').optional(),
            status: Joi.string().required(),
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
    path: '/{bookingStatusHistoryId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const bookingStatusHistory = await BookingStatusHistory.findOne({
          where: {
            bookingStatusHistoryId: request.params.bookingStatusHistoryId,
            ...where,
          },
        });

        if (!bookingStatusHistory) {
          return h.response({ isError: true, message: 'Invalid bookingStatusHistory ID' }).code(404);
        }

        await bookingStatusHistory.destroy();

        return h.response({ isError: false, message: 'bookingStatusHistory Deleted Successfully' }).code(202);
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
      description: 'Delete bookingStatusHistory By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: bookingStatusHistoryParamValidator,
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
];

export async function createBookingStatusHistory({ bookingId, status, comment }: IBookingStatusHistory) {
  const bookingStatusHistoryData = {
    bookingId,
    status,
    comment,
  };
  return await BookingStatusHistory.create(bookingStatusHistoryData);
}
