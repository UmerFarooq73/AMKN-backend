import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IChatSession, IQueryChatSession } from './../interface/chatSession';
import { chatSessionQueryValidator, chatSessionPayloadValidator, chatSessionParamValidator } from './../validator/chatSession';

import sanitizeInput from './../../../util/sanitizeInput';
import { ChatSession } from './../../../models/chatSession';

const Joi = require('joi');
export const ChatSessionRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryChatSession;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.chatSessionId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = ChatSession.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = ChatSession.findAll({
          attributes: [
            [Sequelize.col('ChatSession.chat_session_id'), 'chatSessionId'],
            [Sequelize.col('ChatSession.customer_id'), 'customerId'],
            [
              Sequelize.literal(`CAST((SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "ChatSession".customer_id) AS VARCHAR)`),
              'customerLabel',
            ],
            [Sequelize.col('ChatSession.consultant_id'), 'consultantId'],
            [
              Sequelize.literal(
                `CAST((SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "ChatSession".consultant_id) AS VARCHAR)`,
              ),
              'consultantLabel',
            ],
            [Sequelize.col('ChatSession.started_at'), 'startedAt'],
            [Sequelize.col('ChatSession.ended_at'), 'endedAt'],
            [Sequelize.literal('(SELECT COUNT(*) FROM messages WHERE messages.session_id = "ChatSession".chat_session_id)'), 'chatSessionCount'],
            [Sequelize.literal('CAST("ChatSession".chat_session_id AS VARCHAR)'), 'chatSessionLabel'],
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
      description: 'List of all ChatSession',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: chatSessionQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                chatSessionId: Joi.number().required(),
                customerId: Joi.number().required(),
                customerLabel: Joi.string().required(),
                consultantId: Joi.number().required(),
                consultantLabel: Joi.string().required(),
                startedAt: Joi.string().required(),
                endedAt: Joi.string().required(),
                chatSessionCount: Joi.number(),
                chatSessionLabel: Joi.string(),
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
        const params = request.query as IQueryChatSession;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.chatSessionId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await ChatSession.findAll({
          where: where,
          attributes: [
            [Sequelize.col('ChatSession.chat_session_id'), 'value'],
            [Sequelize.col('chat_session_id'), 'label'],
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
      description: 'List of all ChatSession for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: chatSessionQueryValidator,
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
        const payload = request.payload as IChatSession;

        const chatSession = await ChatSession.create(payload);

        return h.response({ isError: false, message: 'ChatSession has been created successfully.', data: chatSession.get({ plain: true }) }).code(201);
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
      description: 'Add ChatSession',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: chatSessionPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              chatSessionId: Joi.number().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              startedAt: Joi.string().required(),
              endedAt: Joi.string().required(),
              chatSessionCount: Joi.number(),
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
    path: '/{chatSessionId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const chatSession = await ChatSession.findOne({
          attributes: [
            [Sequelize.col('ChatSession.chat_session_id'), 'chatSessionId'],
            [Sequelize.col('ChatSession.ended_at'), 'endedAt'],
            [Sequelize.col('ChatSession.consultant_id'), 'consultantId'],
            [Sequelize.col('ChatSession.started_at'), 'startedAt'],
            [Sequelize.col('ChatSession.customer_id'), 'customerId'],
          ],
          where: {
            chatSessionId: request.params.chatSessionId,
            ...where,
          },
        });

        if (!chatSession) {
          return h.response({ isError: true, message: 'Invalid chatSession ID' }).code(404);
        }

        return h.response(chatSession.get({ plain: true }));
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
      description: 'Get chatSession By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: chatSessionParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            chatSessionId: Joi.number().required(),
            customerId: Joi.number().required(),
            consultantId: Joi.number().required(),
            startedAt: Joi.string().required(),
            endedAt: Joi.string().required(),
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
    path: '/{chatSessionId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IChatSession;

        let where: any = {};

        const chatSession = await ChatSession.findOne({
          where: {
            chatSessionId: request.params.chatSessionId,
            ...where,
          },
        });

        if (!chatSession) {
          return h.response({ isError: true, message: 'Looks invalid chatSession ID' }).code(404);
        }

        await chatSession.update(payload);

        return h.response({ isError: false, message: 'ChatSession updated successfully', data: chatSession.get({ plain: true }) });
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
      description: 'Update ChatSession By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: chatSessionParamValidator,
        payload: chatSessionPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              chatSessionId: Joi.number().required(),
              customerId: Joi.number().required(),
              consultantId: Joi.number().required(),
              startedAt: Joi.string().required(),
              endedAt: Joi.string().required(),
              chatSessionCount: Joi.number(),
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
    path: '/detail/{chatSessionId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const chatSession = await ChatSession.findOne({
          attributes: [
            [Sequelize.col('ChatSession.chat_session_id'), 'chatSessionId'],
            [Sequelize.col('ChatSession.customer_id'), 'customerId'],
            [Sequelize.col('ChatSession.consultant_id'), 'consultantId'],
            [Sequelize.col('ChatSession.started_at'), 'startedAt'],
            [Sequelize.col('ChatSession.ended_at'), 'endedAt'],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "ChatSession".customer_id)'), 'CustomerLabel'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "ChatSession".consultant_id)'),
              'ConsultantLabel',
            ],
          ],
          where: {
            chatSessionId: request.params.chatSessionId,
            ...where,
          },
          include: [...include],
        });

        if (!chatSession) {
          return h.response({ isError: true, message: 'Invalid chatSession ID' }).code(404);
        }

        return h.response(chatSession.get({ plain: true }));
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
      description: 'Get chatSession By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: chatSessionParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            chatSessionId: Joi.number().required(),
            customerId: Joi.number().required(),
            customerLabel: Joi.string().required(),
            consultantId: Joi.number().required(),
            consultantLabel: Joi.string().required(),
            startedAt: Joi.string().required(),
            endedAt: Joi.string().required(),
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
    path: '/{chatSessionId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const chatSession = await ChatSession.findOne({
          where: {
            chatSessionId: request.params.chatSessionId,
            ...where,
          },
        });

        if (!chatSession) {
          return h.response({ isError: true, message: 'Invalid chatSession ID' }).code(404);
        }

        await chatSession.destroy();

        return h.response({ isError: false, message: 'chatSession Deleted Successfully' }).code(202);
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
      description: 'Delete chatSession By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: chatSessionParamValidator,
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
