import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { INotificationSender, IQueryNotificationSender } from './../interface/notificationSender';
import { notificationSenderQueryValidator, notificationSenderPayloadValidator, notificationSenderParamValidator } from './../validator/notificationSender';

import sanitizeInput from './../../../util/sanitizeInput';
import { NotificationSender } from './../../../models/notificationSender';

const Joi = require('joi');
export const NotificationSenderRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryNotificationSender;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.notificationSenderId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = NotificationSender.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = NotificationSender.findAll({
          attributes: [
            [Sequelize.col('NotificationSender.notification_sender_id'), 'notificationSenderId'],
            [Sequelize.col('NotificationSender.notification_id'), 'notificationId'],
            [
              Sequelize.literal(
                `CAST((SELECT "notification".notification_id FROM notifications as "notification" WHERE "notification".notification_id = "NotificationSender".notification_id) AS VARCHAR)`,
              ),
              'notificationLabel',
            ],
            [Sequelize.col('NotificationSender.customer_id'), 'customerId'],
            [
              Sequelize.literal(`CAST((SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "NotificationSender".customer_id) AS VARCHAR)`),
              'customerLabel',
            ],
            [Sequelize.col('NotificationSender.consultant_id'), 'consultantId'],
            [
              Sequelize.literal(
                `CAST((SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "NotificationSender".consultant_id) AS VARCHAR)`,
              ),
              'consultantLabel',
            ],
            [Sequelize.col('NotificationSender.is_read'), 'isRead'],
            [Sequelize.literal('CAST("NotificationSender".notification_sender_id AS VARCHAR)'), 'notificationSenderLabel'],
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
      description: 'List of all NotificationSender',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: notificationSenderQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                notificationSenderId: Joi.number().required(),
                notificationId: Joi.number().required(),
                notificationLabel: Joi.string().required(),
                customerId: Joi.number().allow(null).optional(),
                customerLabel: Joi.string().allow(null).optional(),
                consultantId: Joi.number().allow(null).optional(),
                consultantLabel: Joi.string().allow(null).optional(),
                isRead: Joi.boolean().allow(null).optional(),
                notificationSenderLabel: Joi.string(),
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
        const params = request.query as IQueryNotificationSender;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.notificationSenderId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await NotificationSender.findAll({
          where: where,
          attributes: [
            [Sequelize.col('NotificationSender.notification_sender_id'), 'value'],
            [Sequelize.col('notification_sender_id'), 'label'],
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
      description: 'List of all NotificationSender for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: notificationSenderQueryValidator,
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
        const payload = request.payload as INotificationSender;

        // prepare defaults
        payload.isRead = payload.isRead ?? false;

        const notificationSender = await NotificationSender.create(payload);

        return h.response({ isError: false, message: 'NotificationSender has been created successfully.', data: notificationSender.get({ plain: true }) }).code(201);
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
      description: 'Add NotificationSender',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: notificationSenderPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              notificationSenderId: Joi.number().required(),
              notificationId: Joi.number().required(),
              customerId: Joi.number().allow(null).optional(),
              consultantId: Joi.number().allow(null).optional(),
              isRead: Joi.boolean().allow(null).optional(),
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
    path: '/{notificationSenderId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const notificationSender = await NotificationSender.findOne({
          attributes: [
            [Sequelize.col('NotificationSender.consultant_id'), 'consultantId'],
            [Sequelize.col('NotificationSender.is_read'), 'isRead'],
            [Sequelize.col('NotificationSender.customer_id'), 'customerId'],
            [Sequelize.col('NotificationSender.notification_sender_id'), 'notificationSenderId'],
            [Sequelize.col('NotificationSender.notification_id'), 'notificationId'],
          ],
          where: {
            notificationSenderId: request.params.notificationSenderId,
            ...where,
          },
        });

        if (!notificationSender) {
          return h.response({ isError: true, message: 'Invalid notificationSender ID' }).code(404);
        }

        return h.response(notificationSender.get({ plain: true }));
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
      description: 'Get notificationSender By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationSenderParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            notificationSenderId: Joi.number().required(),
            notificationId: Joi.number().required(),
            customerId: Joi.number().allow(null).optional(),
            consultantId: Joi.number().allow(null).optional(),
            isRead: Joi.boolean().allow(null).optional(),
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
    path: '/{notificationSenderId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as INotificationSender;

        let where: any = {};

        const notificationSender = await NotificationSender.findOne({
          where: {
            notificationSenderId: request.params.notificationSenderId,
            ...where,
          },
        });

        if (!notificationSender) {
          return h.response({ isError: true, message: 'Looks invalid notificationSender ID' }).code(404);
        }

        await notificationSender.update(payload);

        return h.response({ isError: false, message: 'NotificationSender updated successfully', data: notificationSender.get({ plain: true }) });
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
      description: 'Update NotificationSender By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationSenderParamValidator,
        payload: notificationSenderPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              notificationSenderId: Joi.number().required(),
              notificationId: Joi.number().required(),
              customerId: Joi.number().allow(null).optional(),
              consultantId: Joi.number().allow(null).optional(),
              isRead: Joi.boolean().allow(null).optional(),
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
    path: '/detail/{notificationSenderId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const notificationSender = await NotificationSender.findOne({
          attributes: [
            [Sequelize.col('NotificationSender.notification_sender_id'), 'notificationSenderId'],
            [Sequelize.col('NotificationSender.notification_id'), 'notificationId'],
            [Sequelize.col('NotificationSender.customer_id'), 'customerId'],
            [Sequelize.col('NotificationSender.consultant_id'), 'consultantId'],
            [Sequelize.col('NotificationSender.is_read'), 'isRead'],
            [
              Sequelize.literal(
                '(SELECT "notification".notification_id FROM notifications as "notification" WHERE "notification".notification_id = "NotificationSender".notification_id)',
              ),
              'NotificationLabel',
            ],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "NotificationSender".customer_id)'), 'CustomerLabel'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "NotificationSender".consultant_id)'),
              'ConsultantLabel',
            ],
          ],
          where: {
            notificationSenderId: request.params.notificationSenderId,
            ...where,
          },
          include: [...include],
        });

        if (!notificationSender) {
          return h.response({ isError: true, message: 'Invalid notificationSender ID' }).code(404);
        }

        return h.response(notificationSender.get({ plain: true }));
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
      description: 'Get notificationSender By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationSenderParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            notificationSenderId: Joi.number().required(),
            notificationId: Joi.number().required(),
            notificationLabel: Joi.string().required(),
            customerId: Joi.number().allow(null).optional(),
            customerLabel: Joi.string().allow(null).optional(),
            consultantId: Joi.number().allow(null).optional(),
            consultantLabel: Joi.string().allow(null).optional(),
            isRead: Joi.boolean().allow(null).optional(),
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
    path: '/{notificationSenderId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const notificationSender = await NotificationSender.findOne({
          where: {
            notificationSenderId: request.params.notificationSenderId,
            ...where,
          },
        });

        if (!notificationSender) {
          return h.response({ isError: true, message: 'Invalid notificationSender ID' }).code(404);
        }

        await notificationSender.destroy();

        return h.response({ isError: false, message: 'notificationSender Deleted Successfully' }).code(202);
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
      description: 'Delete notificationSender By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationSenderParamValidator,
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
