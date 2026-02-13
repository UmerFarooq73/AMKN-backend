import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IWalletTransaction, IQueryWalletTransaction } from './../interface/walletTransaction';
import { walletTransactionQueryValidator, walletTransactionPayloadValidator, walletTransactionParamValidator } from './../validator/walletTransaction';

import sanitizeInput from './../../../util/sanitizeInput';
import { WalletTransaction } from './../../../models/walletTransaction';

const Joi = require('joi');
export const WalletTransactionRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryWalletTransaction;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.walletTransactionId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        if (params.action) {
          where.action = { [Op.eq]: params.action }; // Exact match for action
        }
        if (params.status) {
          where.status = { [Op.eq]: params.status }; // Exact match for status
        }
        if (params.consultantId) {
          where.consultantId = { [Op.eq]: params.consultantId }; // Exact match for consultantId
        }

        const sortOrder = params.sortOrder ? params.sortOrder : 'created_at'; // Default sort field
        const sortDirection = params.sortDirection === 'DESC' ? 'DESC' : 'ASC';

        // AAA
        const countQuery = WalletTransaction.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = WalletTransaction.findAll({
          attributes: [
            [Sequelize.col('WalletTransaction.wallet_transaction_id'), 'walletTransactionId'],
            [Sequelize.col('WalletTransaction.action'), 'action'],
            [Sequelize.col('WalletTransaction.booking_id'), 'bookingId'],
            [Sequelize.col('WalletTransaction.consultant_id'), 'consultantId'],
            [Sequelize.col('WalletTransaction.comment'), 'comment'],
            [Sequelize.col('WalletTransaction.status'), 'status'],
            [Sequelize.col('WalletTransaction.amount'), 'amount'],
            [Sequelize.col('WalletTransaction.created_at'), 'createdAt'],
          ],
          where: where,
          include: [...include],
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
          order: [[Sequelize.col(`WalletTransaction.${sortOrder}`), sortDirection]],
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
      description: 'List of all WalletTransaction',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        query: walletTransactionQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                walletTransactionId: Joi.number().required(),
                action: Joi.string().required(),
                bookingId: Joi.number().allow(null).optional(),
                consultantId: Joi.number().allow(null).optional(),
                comment: Joi.string().allow(null).empty('').optional(),
                status: Joi.string().allow(null).empty('').optional(),
                amount: Joi.number().required(),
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
        const params = request.query as IQueryWalletTransaction;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.walletTransactionId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await WalletTransaction.findAll({
          where: where,
          attributes: [
            [Sequelize.col('WalletTransaction.wallet_transaction_id'), 'value'],
            [Sequelize.col('wallet_transaction_id'), 'label'],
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
      description: 'List of all WalletTransaction for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: walletTransactionQueryValidator,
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
        const payload = request.payload as IWalletTransaction;

        const walletTransaction = await WalletTransaction.create(payload);

        return h.response({ isError: false, message: 'WalletTransaction has been created successfully.', data: walletTransaction.get({ plain: true }) }).code(201);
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
      description: 'Add WalletTransaction',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: walletTransactionPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              walletTransactionId: Joi.number().required(),
              action: Joi.string().required(),
              customerId: Joi.number().allow(null).optional(),
              bookingId: Joi.number().allow(null).optional(),
              consultantId: Joi.number().allow(null).optional(),
              comment: Joi.string().allow(null).empty('').optional(),
              status: Joi.string().allow(null).empty('').optional(),
              amount: Joi.number().required(),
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
    path: '/{walletTransactionId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const walletTransaction = await WalletTransaction.findOne({
          attributes: [
            [Sequelize.col('WalletTransaction.comment'), 'comment'],
            [Sequelize.col('WalletTransaction.status'), 'status'],
            [Sequelize.col('WalletTransaction.booking_id'), 'bookingId'],
            [Sequelize.col('WalletTransaction.action'), 'action'],
            [Sequelize.col('WalletTransaction.wallet_transaction_id'), 'walletTransactionId'],
            [Sequelize.col('WalletTransaction.amount'), 'amount'],
            [Sequelize.col('WalletTransaction.customer_id'), 'customerId'],
            [Sequelize.col('WalletTransaction.consultant_id'), 'consultantId'],
          ],
          where: {
            walletTransactionId: request.params.walletTransactionId,
            ...where,
          },
        });

        if (!walletTransaction) {
          return h.response({ isError: true, message: 'Invalid walletTransaction ID' }).code(404);
        }

        return h.response(walletTransaction.get({ plain: true }));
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
      description: 'Get walletTransaction By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: walletTransactionParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            walletTransactionId: Joi.number().required(),
            action: Joi.string().required(),
            customerId: Joi.number().allow(null).optional(),
            bookingId: Joi.number().allow(null).optional(),
            consultantId: Joi.number().allow(null).optional(),
            comment: Joi.string().allow(null).empty('').optional(),
            status: Joi.string().allow(null).empty('').optional(),
            amount: Joi.number().required(),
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
    path: '/{walletTransactionId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IWalletTransaction;

        let where: any = {};

        const walletTransaction = await WalletTransaction.findOne({
          where: {
            walletTransactionId: request.params.walletTransactionId,
            ...where,
          },
        });

        if (!walletTransaction) {
          return h.response({ isError: true, message: 'Looks invalid walletTransaction ID' }).code(404);
        }

        await walletTransaction.update(payload);

        return h.response({ isError: false, message: 'WalletTransaction updated successfully', data: walletTransaction.get({ plain: true }) });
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
      description: 'Update WalletTransaction By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: walletTransactionParamValidator,
        payload: walletTransactionPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              walletTransactionId: Joi.number().required(),
              action: Joi.string().required(),
              customerId: Joi.number().allow(null).optional(),
              bookingId: Joi.number().allow(null).optional(),
              consultantId: Joi.number().allow(null).optional(),
              comment: Joi.string().allow(null).empty('').optional(),
              status: Joi.string().allow(null).empty('').optional(),
              amount: Joi.number().required(),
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
    path: '/detail/{walletTransactionId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const walletTransaction = await WalletTransaction.findOne({
          attributes: [
            [Sequelize.col('WalletTransaction.wallet_transaction_id'), 'walletTransactionId'],
            [Sequelize.col('WalletTransaction.action'), 'action'],
            [Sequelize.col('WalletTransaction.customer_id'), 'customerId'],
            [Sequelize.col('WalletTransaction.booking_id'), 'bookingId'],
            [Sequelize.col('WalletTransaction.consultant_id'), 'consultantId'],
            [Sequelize.col('WalletTransaction.comment'), 'comment'],
            [Sequelize.col('WalletTransaction.status'), 'status'],
            [Sequelize.col('WalletTransaction.amount'), 'amount'],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "WalletTransaction".customer_id)'), 'CustomerLabel'],
            [Sequelize.literal('(SELECT "booking".booking_id FROM bookings as "booking" WHERE "booking".booking_id = "WalletTransaction".booking_id)'), 'BookingLabel'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "WalletTransaction".consultant_id)'),
              'ConsultantLabel',
            ],
          ],
          where: {
            walletTransactionId: request.params.walletTransactionId,
            ...where,
          },
          include: [...include],
        });

        if (!walletTransaction) {
          return h.response({ isError: true, message: 'Invalid walletTransaction ID' }).code(404);
        }

        return h.response(walletTransaction.get({ plain: true }));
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
      description: 'Get walletTransaction By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: walletTransactionParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            walletTransactionId: Joi.number().required(),
            action: Joi.string().required(),
            customerId: Joi.number().allow(null).optional(),
            customerLabel: Joi.string().allow(null).optional(),
            bookingId: Joi.number().allow(null).optional(),
            bookingLabel: Joi.string().allow(null).optional(),
            consultantId: Joi.number().allow(null).optional(),
            consultantLabel: Joi.string().allow(null).optional(),
            comment: Joi.string().allow(null).empty('').optional(),
            status: Joi.string().allow(null).empty('').optional(),
            amount: Joi.number().required(),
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
    path: '/{walletTransactionId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const walletTransaction = await WalletTransaction.findOne({
          where: {
            walletTransactionId: request.params.walletTransactionId,
            ...where,
          },
        });

        if (!walletTransaction) {
          return h.response({ isError: true, message: 'Invalid walletTransaction ID' }).code(404);
        }

        await walletTransaction.destroy();

        return h.response({ isError: false, message: 'walletTransaction Deleted Successfully' }).code(202);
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
      description: 'Delete walletTransaction By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: walletTransactionParamValidator,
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
