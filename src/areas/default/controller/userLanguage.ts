import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IUserLanguage, IQueryUserLanguage } from './../interface/userLanguage';
import { userLanguageQueryValidator, userLanguagePayloadValidator, userLanguageParamValidator } from './../validator/userLanguage';

import sanitizeInput from './../../../util/sanitizeInput';
import { UserLanguage } from './../../../models/userLanguage';

const Joi = require('joi');
export const UserLanguageRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryUserLanguage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.userLanguageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = UserLanguage.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = UserLanguage.findAll({
          attributes: [
            [Sequelize.col('UserLanguage.user_language_id'), 'userLanguageId'],
            [Sequelize.col('UserLanguage.user_id'), 'userId'],
            [Sequelize.literal(`CAST((SELECT "user".user_id FROM users as "user" WHERE "user".user_id = "UserLanguage".user_id) AS VARCHAR)`), 'userLabel'],
            [Sequelize.col('UserLanguage.language_id'), 'languageId'],
            [
              Sequelize.literal(`CAST((SELECT "language".language_id FROM languages as "language" WHERE "language".language_id = "UserLanguage".language_id) AS VARCHAR)`),
              'languageLabel',
            ],
            [Sequelize.col('UserLanguage.level'), 'level'],
            [Sequelize.literal('CAST("UserLanguage".user_language_id AS VARCHAR)'), 'userLanguageLabel'],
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
      description: 'List of all UserLanguage',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: userLanguageQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                userLanguageId: Joi.number().required(),
                userId: Joi.number().required(),
                userLabel: Joi.string().required(),
                languageId: Joi.number().required(),
                languageLabel: Joi.string().required(),
                level: Joi.string().allow(null).empty('').optional(),
                userLanguageLabel: Joi.string(),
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
        const params = request.query as IQueryUserLanguage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.userLanguageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await UserLanguage.findAll({
          where: where,
          attributes: [
            [Sequelize.col('UserLanguage.user_language_id'), 'value'],
            [Sequelize.col('user_language_id'), 'label'],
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
      description: 'List of all UserLanguage for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: userLanguageQueryValidator,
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
        const payload = request.payload as IUserLanguage;

        const userLanguage = await UserLanguage.create(payload);

        return h.response({ isError: false, message: 'UserLanguage has been created successfully.', data: userLanguage.get({ plain: true }) }).code(201);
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
      description: 'Add UserLanguage',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: userLanguagePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              userLanguageId: Joi.number().required(),
              userId: Joi.number().required(),
              languageId: Joi.number().required(),
              level: Joi.string().allow(null).empty('').optional(),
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
    path: '/{userLanguageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const userLanguage = await UserLanguage.findOne({
          attributes: [
            [Sequelize.col('UserLanguage.language_id'), 'languageId'],
            [Sequelize.col('UserLanguage.user_id'), 'userId'],
            [Sequelize.col('UserLanguage.level'), 'level'],
            [Sequelize.col('UserLanguage.user_language_id'), 'userLanguageId'],
          ],
          where: {
            userLanguageId: request.params.userLanguageId,
            ...where,
          },
        });

        if (!userLanguage) {
          return h.response({ isError: true, message: 'Invalid userLanguage ID' }).code(404);
        }

        return h.response(userLanguage.get({ plain: true }));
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
      description: 'Get userLanguage By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userLanguageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            userLanguageId: Joi.number().required(),
            userId: Joi.number().required(),
            languageId: Joi.number().required(),
            level: Joi.string().allow(null).empty('').optional(),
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
    path: '/{userLanguageId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IUserLanguage;

        let where: any = {};

        const userLanguage = await UserLanguage.findOne({
          where: {
            userLanguageId: request.params.userLanguageId,
            ...where,
          },
        });

        if (!userLanguage) {
          return h.response({ isError: true, message: 'Looks invalid userLanguage ID' }).code(404);
        }

        await userLanguage.update(payload);

        return h.response({ isError: false, message: 'UserLanguage updated successfully', data: userLanguage.get({ plain: true }) });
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
      description: 'Update UserLanguage By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userLanguageParamValidator,
        payload: userLanguagePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              userLanguageId: Joi.number().required(),
              userId: Joi.number().required(),
              languageId: Joi.number().required(),
              level: Joi.string().allow(null).empty('').optional(),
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
    path: '/detail/{userLanguageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const userLanguage = await UserLanguage.findOne({
          attributes: [
            [Sequelize.col('UserLanguage.user_language_id'), 'userLanguageId'],
            [Sequelize.col('UserLanguage.user_id'), 'userId'],
            [Sequelize.col('UserLanguage.language_id'), 'languageId'],
            [Sequelize.col('UserLanguage.level'), 'level'],
            [Sequelize.literal('(SELECT "user".user_id FROM users as "user" WHERE "user".user_id = "UserLanguage".user_id)'), 'UserLabel'],
            [Sequelize.literal('(SELECT "language".language_id FROM languages as "language" WHERE "language".language_id = "UserLanguage".language_id)'), 'LanguageLabel'],
          ],
          where: {
            userLanguageId: request.params.userLanguageId,
            ...where,
          },
          include: [...include],
        });

        if (!userLanguage) {
          return h.response({ isError: true, message: 'Invalid userLanguage ID' }).code(404);
        }

        return h.response(userLanguage.get({ plain: true }));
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
      description: 'Get userLanguage By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userLanguageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            userLanguageId: Joi.number().required(),
            userId: Joi.number().required(),
            userLabel: Joi.string().required(),
            languageId: Joi.number().required(),
            languageLabel: Joi.string().required(),
            level: Joi.string().allow(null).empty('').optional(),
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
    path: '/{userLanguageId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const userLanguage = await UserLanguage.findOne({
          where: {
            userLanguageId: request.params.userLanguageId,
            ...where,
          },
        });

        if (!userLanguage) {
          return h.response({ isError: true, message: 'Invalid userLanguage ID' }).code(404);
        }

        await userLanguage.destroy();

        return h.response({ isError: false, message: 'userLanguage Deleted Successfully' }).code(202);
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
      description: 'Delete userLanguage By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userLanguageParamValidator,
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
