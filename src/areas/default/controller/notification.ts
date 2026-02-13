import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { INotification, RNotification, IQueryNotification } from './../interface/notification';
import { notificationQueryValidator, notificationPayloadValidator, notificationParamValidator } from './../validator/notification';

import sanitizeInput from './../../../util/sanitizeInput';
import { Notification } from './../../../models/notification';
import { NotificationSender } from '../../../models/notificationSender';
import { notificationSenderParamValidator } from './../validator/notificationSender';
import { updateLocale } from 'moment';

const Joi = require('joi');
export const NotificationRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryNotification;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const whereSender: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (params.consultantId) {
          whereSender.consultant_id = params.consultantId;
        }

        if (params.customerId) {
          whereSender.customer_id = params.customerId;
        }

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.notificationId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        const countQuery = Notification.count({
          distinct: true,
          where: where,
          include: [
            {
              model: NotificationSender,
              as: 'notificationSenders',
              attributes: [],
              where: whereSender,
            },
          ],
        });

        const unreadCountQuery = Notification.count({
          distinct: true,
          where: where,
          include: [
            {
              model: NotificationSender,
              as: 'notificationSenders',
              attributes: [],
              where: {
                ...whereSender,
                is_read: false,
              },
            },
          ],
        });

        const rowsQuery = Notification.findAll({
          attributes: [
            [Sequelize.col('Notification.notification_id'), 'notificationId'],
            [Sequelize.col('Notification.title'), 'title'],
            [Sequelize.col('Notification.title_ar'), 'titleAr'],
            [Sequelize.col('Notification.body'), 'body'],
            [Sequelize.col('Notification.body_ar'), 'bodyAr'],
            [Sequelize.col('Notification.img_url'), 'imgUrl'],
            [Sequelize.col('Notification.icon'), 'icon'],
            [Sequelize.col('Notification.created_at'), 'createdAt'],
            [Sequelize.col('Notification.updated_at'), 'updatedAt'],
          ],
          where: where,
          include: [
            ...include,
            {
              model: NotificationSender,
              as: 'notificationSenders',
              attributes: [
                [Sequelize.col('is_read'), 'isRead'],
                [Sequelize.col('notification_sender_id'), 'notificationSenderId'],
              ],
              where: whereSender,
            },
          ],
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
          order: [['notification_id', 'DESC']],
        });

        // resolve rows and count
        const [count, rows, unreadCount] = await Promise.all([countQuery, rowsQuery, unreadCountQuery]);

        // Transform rows to plain objects
        const plainRows = rows.map((row) => row.get({ plain: true }));

        return h.response({
          results: plainRows,
          total: count,
          unreadTotal: unreadCount,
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
      description: 'List of all Notification',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        query: notificationQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                notificationId: Joi.number(),
                title: Joi.string().allow(null).empty('').optional(),
                titleAr: Joi.string().allow(null).empty('').optional(),
                body: Joi.string().allow(null).empty('').optional(),
                bodyAr: Joi.string().allow(null).empty('').optional(),
                imgUrl: Joi.string().allow(null).empty('').optional(),
                icon: Joi.string().allow(null).empty('').optional(),
                createdAt: Joi.date(),
                notificationSenders: Joi.array().items(
                  Joi.object({
                    isRead: Joi.boolean().allow(null).optional(),
                    notificationSenderId: Joi.number().allow(null).optional(),
                  }),
                ),
              }).unknown(),
            ),
            unreadTotal: Joi.number(),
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
        const params = request.query as IQueryNotification;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.notificationId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Notification.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Notification.notification_id'), 'value'],
            [Sequelize.col('notification_id'), 'label'],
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
      description: 'List of all Notification for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: notificationQueryValidator,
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
        const payload = request.payload as INotification;

        const notification = await Notification.create(payload);

        return h.response({ isError: false, message: 'Notification has been created successfully.', data: notification.get({ plain: true }) }).code(201);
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
      description: 'Add Notification',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: notificationPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              notificationId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              body: Joi.string().allow(null).empty('').optional(),
              imgUrl: Joi.string().allow(null).empty('').optional(),
              icon: Joi.string().allow(null).empty('').optional(),
              notificationCount: Joi.number(),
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
    path: '/read/{notificationSenderId}',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as RNotification;

        let where: any = {};
        const notificationSender = await NotificationSender.findOne({
          attributes: ['notificationSenderId', 'notificationId', 'customerId', 'consultantId', 'isRead'],
          where: {
            notificationSenderId: request.params.notificationSenderId,
            ...where,
          },
        });

        if (!notificationSender) {
          return h
            .response({
              isError: true,
              message: 'NotificationSender not found',
            })
            .code(404);
        }

        await notificationSender.update({ isRead: true });

        return h.response({ isError: false, message: 'Notification has been created successfully.', data: notificationSender.get({ plain: true }) }).code(201);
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
      description: 'Add Notification',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        params: notificationSenderParamValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              notificationSenderId: Joi.number().optional(),
              notificationId: Joi.number().optional(),
              customerId: Joi.number().allow(null).optional(),
              consultantId: Joi.number().allow(null).optional(),
              isRead: Joi.boolean().optional(),
              createdAt: Joi.date().iso(),
              updatedAt: Joi.date().iso(),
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
    path: '/{notificationId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const notification = await Notification.findOne({
          attributes: [
            [Sequelize.col('Notification.title'), 'title'],
            [Sequelize.col('Notification.img_url'), 'imgUrl'],
            [Sequelize.col('Notification.icon'), 'icon'],
            [Sequelize.col('Notification.body'), 'body'],
            [Sequelize.col('Notification.notification_id'), 'notificationId'],
          ],
          where: {
            notificationId: request.params.notificationId,
            ...where,
          },
        });

        if (!notification) {
          return h.response({ isError: true, message: 'Invalid notification ID' }).code(404);
        }

        return h.response(notification.get({ plain: true }));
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
      description: 'Get notification By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            notificationId: Joi.number().required(),
            title: Joi.string().allow(null).empty('').optional(),
            body: Joi.string().allow(null).empty('').optional(),
            imgUrl: Joi.string().allow(null).empty('').optional(),
            icon: Joi.string().allow(null).empty('').optional(),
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
    path: '/{notificationId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as INotification;

        let where: any = {};

        const notification = await Notification.findOne({
          where: {
            notificationId: request.params.notificationId,
            ...where,
          },
        });

        if (!notification) {
          return h.response({ isError: true, message: 'Looks invalid notification ID' }).code(404);
        }

        await notification.update(payload);

        return h.response({ isError: false, message: 'Notification updated successfully', data: notification.get({ plain: true }) });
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
      description: 'Update Notification By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationParamValidator,
        payload: notificationPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              notificationId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              body: Joi.string().allow(null).empty('').optional(),
              imgUrl: Joi.string().allow(null).empty('').optional(),
              icon: Joi.string().allow(null).empty('').optional(),
              notificationCount: Joi.number(),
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
    path: '/detail/{notificationId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const notification = await Notification.findOne({
          attributes: [
            [Sequelize.col('Notification.notification_id'), 'notificationId'],
            [Sequelize.col('Notification.title'), 'title'],
            [Sequelize.col('Notification.body'), 'body'],
            [Sequelize.col('Notification.img_url'), 'imgUrl'],
            [Sequelize.col('Notification.icon'), 'icon'],
          ],
          where: {
            notificationId: request.params.notificationId,
            ...where,
          },
          include: [...include],
        });

        if (!notification) {
          return h.response({ isError: true, message: 'Invalid notification ID' }).code(404);
        }

        return h.response(notification.get({ plain: true }));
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
      description: 'Get notification By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            notificationId: Joi.number().required(),
            title: Joi.string().allow(null).empty('').optional(),
            body: Joi.string().allow(null).empty('').optional(),
            imgUrl: Joi.string().allow(null).empty('').optional(),
            icon: Joi.string().allow(null).empty('').optional(),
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
    path: '/{notificationId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const notification = await Notification.findOne({
          where: {
            notificationId: request.params.notificationId,
            ...where,
          },
        });

        if (!notification) {
          return h.response({ isError: true, message: 'Invalid notification ID' }).code(404);
        }

        await notification.destroy();

        return h.response({ isError: false, message: 'notification Deleted Successfully' }).code(202);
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
      description: 'Delete notification By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: notificationParamValidator,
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
