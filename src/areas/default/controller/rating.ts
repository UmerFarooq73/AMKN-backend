import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IRating, IQueryRating } from './../interface/rating';
import { ratingQueryValidator, ratingPayloadValidator, ratingParamValidator } from './../validator/rating';

import sanitizeInput from './../../../util/sanitizeInput';
import { Rating } from './../../../models/rating';

const Joi = require('joi');
export const RatingRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryRating;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.ratingId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = Rating.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Rating.findAll({
          attributes: [
            [Sequelize.col('Rating.rating_id'), 'ratingId'],
            [Sequelize.col('Rating.consultant_id'), 'consultantId'],
            [
              Sequelize.literal(`CAST((SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "Rating".consultant_id) AS VARCHAR)`),
              'consultantLabel',
            ],
            [Sequelize.col('Rating.customer_id'), 'customerId'],
            [
              Sequelize.literal(`CAST((SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "Rating".customer_id) AS VARCHAR)`),
              'customerLabel',
            ],
            [Sequelize.col('Rating.rating'), 'rating'],
            [Sequelize.col('Rating.comment'), 'comment'],
            [Sequelize.literal('CAST("Rating".rating_id AS VARCHAR)'), 'ratingLabel'],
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
      description: 'List of all Rating',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: ratingQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                ratingId: Joi.number().required(),
                consultantId: Joi.number().required(),
                consultantLabel: Joi.string().required(),
                customerId: Joi.number().required(),
                customerLabel: Joi.string().required(),
                rating: Joi.boolean().required(),
                comment: Joi.string().allow(null).empty('').optional(),
                ratingLabel: Joi.string(),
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
        const params = request.query as IQueryRating;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.ratingId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Rating.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Rating.rating_id'), 'value'],
            [Sequelize.col('rating_id'), 'label'],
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
      description: 'List of all Rating for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: ratingQueryValidator,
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
        const payload = request.payload as IRating;

        // prepare defaults
        payload.rating = payload.rating ?? false;

        const rating = await Rating.create(payload);

        return h.response({ isError: false, message: request.i18n.rating_created, data: rating.get({ plain: true }) }).code(201);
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
      description: 'Add Rating',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: ratingPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              ratingId: Joi.number().required(),
              consultantId: Joi.number().required(),
              customerId: Joi.number().required(),
              rating: Joi.boolean().required(),
              comment: Joi.string().allow(null).empty('').optional(),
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
    path: '/{ratingId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const rating = await Rating.findOne({
          attributes: [
            [Sequelize.col('Rating.customer_id'), 'customerId'],
            [Sequelize.col('Rating.rating_id'), 'ratingId'],
            [Sequelize.col('Rating.rating'), 'rating'],
            [Sequelize.col('Rating.consultant_id'), 'consultantId'],
            [Sequelize.col('Rating.comment'), 'comment'],
          ],
          where: {
            ratingId: request.params.ratingId,
            ...where,
          },
        });

        if (!rating) {
          return h.response({ isError: true, message: 'Invalid rating ID' }).code(404);
        }

        return h.response(rating.get({ plain: true }));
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
      description: 'Get rating By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: ratingParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            ratingId: Joi.number().required(),
            consultantId: Joi.number().required(),
            customerId: Joi.number().required(),
            rating: Joi.boolean().required(),
            comment: Joi.string().allow(null).empty('').optional(),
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
    path: '/{ratingId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IRating;

        let where: any = {};

        const rating = await Rating.findOne({
          where: {
            ratingId: request.params.ratingId,
            ...where,
          },
        });

        if (!rating) {
          return h.response({ isError: true, message: 'Looks invalid rating ID' }).code(404);
        }

        await rating.update(payload);

        return h.response({ isError: false, message: 'Rating updated successfully', data: rating.get({ plain: true }) });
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
      description: 'Update Rating By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: ratingParamValidator,
        payload: ratingPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              ratingId: Joi.number().required(),
              consultantId: Joi.number().required(),
              customerId: Joi.number().required(),
              rating: Joi.boolean().required(),
              comment: Joi.string().allow(null).empty('').optional(),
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
    path: '/detail/{ratingId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const rating = await Rating.findOne({
          attributes: [
            [Sequelize.col('Rating.rating_id'), 'ratingId'],
            [Sequelize.col('Rating.consultant_id'), 'consultantId'],
            [Sequelize.col('Rating.customer_id'), 'customerId'],
            [Sequelize.col('Rating.rating'), 'rating'],
            [Sequelize.col('Rating.comment'), 'comment'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "Rating".consultant_id)'),
              'ConsultantLabel',
            ],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "Rating".customer_id)'), 'CustomerLabel'],
          ],
          where: {
            ratingId: request.params.ratingId,
            ...where,
          },
          include: [...include],
        });

        if (!rating) {
          return h.response({ isError: true, message: 'Invalid rating ID' }).code(404);
        }

        return h.response(rating.get({ plain: true }));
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
      description: 'Get rating By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: ratingParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            ratingId: Joi.number().required(),
            consultantId: Joi.number().required(),
            consultantLabel: Joi.string().required(),
            customerId: Joi.number().required(),
            customerLabel: Joi.string().required(),
            rating: Joi.boolean().required(),
            comment: Joi.string().allow(null).empty('').optional(),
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
    path: '/{ratingId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const rating = await Rating.findOne({
          where: {
            ratingId: request.params.ratingId,
            ...where,
          },
        });

        if (!rating) {
          return h.response({ isError: true, message: 'Invalid rating ID' }).code(404);
        }

        await rating.destroy();

        return h.response({ isError: false, message: 'rating Deleted Successfully' }).code(202);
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
      description: 'Delete rating By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: ratingParamValidator,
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
