import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { ILanguage, IQueryLanguage } from './../interface/language';
import { languageQueryValidator, languagePayloadValidator, languageParamValidator } from './../validator/language';

import sanitizeInput from './../../../util/sanitizeInput';
import { Language } from './../../../models/language';

const Joi = require('joi');
export const LanguageRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryLanguage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.languageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = Language.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Language.findAll({
          attributes: [
            [Sequelize.col('Language.language_id'), 'languageId'],
            [Sequelize.col('Language.title'), 'title'],
            [Sequelize.literal('(SELECT COUNT(*) FROM user_languages WHERE user_languages.language_id = "Language".language_id)'), 'languageCount'],
            [Sequelize.literal('CAST("Language".language_id AS VARCHAR)'), 'languageLabel'],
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
      description: 'List of all Language',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant', 'customer', 'admin'] }],
      },
      validate: {
        query: languageQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                languageId: Joi.number().required(),
                title: Joi.string().allow(null).empty('').optional(),
                languageCount: Joi.number(),
                languageLabel: Joi.string(),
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
        const params = request.query as IQueryLanguage;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.languageId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Language.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Language.language_id'), 'value'],
            [Sequelize.col('Language.title'), 'label'],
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
      description: 'List of all Language for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        query: languageQueryValidator,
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
        const payload = request.payload as ILanguage;

        const language = await Language.create(payload);

        return h.response({ isError: false, message: 'Language has been created successfully.', data: language.get({ plain: true }) }).code(201);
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
      description: 'Add Language',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: languagePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              languageId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              languageCount: Joi.number(),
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
    path: '/{languageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const language = await Language.findOne({
          attributes: [
            [Sequelize.col('Language.title'), 'title'],
            [Sequelize.col('Language.language_id'), 'languageId'],
          ],
          where: {
            languageId: request.params.languageId,
            ...where,
          },
        });

        if (!language) {
          return h.response({ isError: true, message: 'Invalid language ID' }).code(404);
        }

        return h.response(language.get({ plain: true }));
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
      description: 'Get language By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: languageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            languageId: Joi.number().required(),
            title: Joi.string().allow(null).empty('').optional(),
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
    path: '/{languageId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as ILanguage;

        let where: any = {};

        const language = await Language.findOne({
          where: {
            languageId: request.params.languageId,
            ...where,
          },
        });

        if (!language) {
          return h.response({ isError: true, message: 'Looks invalid language ID' }).code(404);
        }

        await language.update(payload);

        return h.response({ isError: false, message: 'Language updated successfully', data: language.get({ plain: true }) });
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
      description: 'Update Language By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: languageParamValidator,
        payload: languagePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              languageId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              languageCount: Joi.number(),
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
    path: '/detail/{languageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const language = await Language.findOne({
          attributes: [
            [Sequelize.col('Language.language_id'), 'languageId'],
            [Sequelize.col('Language.title'), 'title'],
          ],
          where: {
            languageId: request.params.languageId,
            ...where,
          },
          include: [...include],
        });

        if (!language) {
          return h.response({ isError: true, message: 'Invalid language ID' }).code(404);
        }

        return h.response(language.get({ plain: true }));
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
      description: 'Get language By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: languageParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            languageId: Joi.number().required(),
            title: Joi.string().allow(null).empty('').optional(),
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
    path: '/{languageId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const language = await Language.findOne({
          where: {
            languageId: request.params.languageId,
            ...where,
          },
        });

        if (!language) {
          return h.response({ isError: true, message: 'Invalid language ID' }).code(404);
        }

        await language.destroy();

        return h.response({ isError: false, message: 'language Deleted Successfully' }).code(202);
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
      description: 'Delete language By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: languageParamValidator,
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
