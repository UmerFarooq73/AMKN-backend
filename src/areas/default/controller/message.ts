import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IMessage, IQueryMessage } from './../interface/message';
import { messageQueryValidator, messagePayloadValidator, messageParamValidator } from './../validator/message';

import sanitizeInput from './../../../util/sanitizeInput';
import { Message } from './../../../models/message';

const Joi = require('joi');
export const MessageRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryMessage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.messageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = Message.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Message.findAll({
          attributes: [
            [Sequelize.col('Message.message_id'), 'messageId'],
            [Sequelize.col('Message.message_id'), 'messageId'],
            [Sequelize.col('Message.sender_id'), 'senderId'],
            [Sequelize.col('Message.session_id'), 'sessionId'],
            [
              Sequelize.literal(
                `CAST((SELECT "chatSession".chat_session_id FROM chat_sessions as "chatSession" WHERE "chatSession".chat_session_id = "Message".session_id) AS VARCHAR)`,
              ),
              'chatSessionLabel',
            ],
            [Sequelize.col('Message.message_text'), 'messageText'],
            [Sequelize.col('Message.type'), 'type'],
            [Sequelize.literal('CAST("Message".message_id AS VARCHAR)'), 'messageLabel'],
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
      description: 'List of all Message',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: messageQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                messageId: Joi.number().required(),
                senderId: Joi.number().required(),
                sessionId: Joi.number().required(),
                chatSessionLabel: Joi.string().required(),
                messageText: Joi.string().required(),
                type: Joi.string().allow(null).empty('').optional(),
                messageLabel: Joi.string(),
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
        const params = request.query as IQueryMessage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.messageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Message.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Message.message_id'), 'value'],
            [Sequelize.col('message_id'), 'label'],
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
      description: 'List of all Message for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: messageQueryValidator,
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
        const payload = request.payload as IMessage;

        const message = await Message.create(payload);

        return h.response({ isError: false, message: 'Message has been created successfully.', data: message.get({ plain: true }) }).code(201);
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
      description: 'Add Message',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: messagePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              messageId: Joi.number().required(),
              senderId: Joi.number().required(),
              sessionId: Joi.number().required(),
              messageText: Joi.string().required(),
              type: Joi.string().allow(null).empty('').optional(),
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
    path: '/{messageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const message = await Message.findOne({
          attributes: [
            [Sequelize.col('Message.session_id'), 'sessionId'],
            [Sequelize.col('Message.type'), 'type'],
            [Sequelize.col('Message.message_id'), 'messageId'],
            [Sequelize.col('Message.sender_id'), 'senderId'],
            [Sequelize.col('Message.message_text'), 'messageText'],
            [Sequelize.col('Message.message_id'), 'messageId'],
          ],
          where: {
            messageId: request.params.messageId,
            ...where,
          },
        });

        if (!message) {
          return h.response({ isError: true, message: 'Invalid message ID' }).code(404);
        }

        return h.response(message.get({ plain: true }));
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
      description: 'Get message By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: messageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            messageId: Joi.number().required(),
            senderId: Joi.number().required(),
            sessionId: Joi.number().required(),
            messageText: Joi.string().required(),
            type: Joi.string().allow(null).empty('').optional(),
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
    path: '/{messageId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IMessage;

        let where: any = {};

        const message = await Message.findOne({
          where: {
            messageId: request.params.messageId,
            ...where,
          },
        });

        if (!message) {
          return h.response({ isError: true, message: 'Looks invalid message ID' }).code(404);
        }

        await message.update(payload);

        return h.response({ isError: false, message: 'Message updated successfully', data: message.get({ plain: true }) });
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
      description: 'Update Message By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: messageParamValidator,
        payload: messagePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              messageId: Joi.number().required(),
              senderId: Joi.number().required(),
              sessionId: Joi.number().required(),
              messageText: Joi.string().required(),
              type: Joi.string().allow(null).empty('').optional(),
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
    path: '/detail/{messageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const message = await Message.findOne({
          attributes: [
            [Sequelize.col('Message.message_id'), 'messageId'],
            [Sequelize.col('Message.message_id'), 'messageId'],
            [Sequelize.col('Message.sender_id'), 'senderId'],
            [Sequelize.col('Message.session_id'), 'sessionId'],
            [Sequelize.col('Message.message_text'), 'messageText'],
            [Sequelize.col('Message.type'), 'type'],
            [
              Sequelize.literal('(SELECT "chatSession".chat_session_id FROM chat_sessions as "chatSession" WHERE "chatSession".chat_session_id = "Message".session_id)'),
              'ChatSessionLabel',
            ],
          ],
          where: {
            messageId: request.params.messageId,
            ...where,
          },
          include: [...include],
        });

        if (!message) {
          return h.response({ isError: true, message: 'Invalid message ID' }).code(404);
        }

        return h.response(message.get({ plain: true }));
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
      description: 'Get message By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: messageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            messageId: Joi.number().required(),
            senderId: Joi.number().required(),
            sessionId: Joi.number().required(),
            chatSessionLabel: Joi.string().required(),
            messageText: Joi.string().required(),
            type: Joi.string().allow(null).empty('').optional(),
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
    path: '/{messageId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const message = await Message.findOne({
          where: {
            messageId: request.params.messageId,
            ...where,
          },
        });

        if (!message) {
          return h.response({ isError: true, message: 'Invalid message ID' }).code(404);
        }

        await message.destroy();

        return h.response({ isError: false, message: 'message Deleted Successfully' }).code(202);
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
      description: 'Delete message By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: messageParamValidator,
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
