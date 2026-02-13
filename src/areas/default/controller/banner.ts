import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import Joi from 'joi';
import { BaseError } from 'sequelize';
import { Banner } from '../../../models/banner';
import { IBanner, IQueryBanner } from './../interface/banner';
import { bannerPayloadValidator, bannerParamValidator, bannerQueryValidator } from './../validator/banner';

export const BannerRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'POST',
    handler: async (request: Request | any, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBanner;

        const banner = await Banner.create(payload);

        return h
          .response({
            isError: false,
            message: 'Banner uploaded successfully',
            data: banner.get({ plain: true }),
          })
          .code(200);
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
      description: 'Create Banner',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        payload: bannerPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              bannerId: Joi.number().optional(),
              title: Joi.string().allow(null).empty('').optional(),
              imageurl: Joi.string().optional(),
              language: Joi.string().allow(null).empty('').optional(),
              createdAt: Joi.date().optional(),
              updatedAt: Joi.date().optional(),
            }).optional(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/{bannerId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const banner = await Banner.findOne({
          where: {
            bannerId: request.params.bannerId,
            ...where,
          },
        });

        if (!banner) {
          return h.response({ isError: true, message: 'Invalid banner ID' }).code(404);
        }

        await banner.destroy();

        return h.response({ isError: false, message: 'banner Deleted Successfully' }).code(202);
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
      description: 'Delete banner By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: bannerParamValidator,
      },
      response: {
        status: {
          202: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
          }),
          404: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '/{bannerId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IBanner;

        let where: any = {};

        const banner = await Banner.findOne({
          where: {
            bannerId: request.params.bannerId,
            ...where,
          },
        });

        if (!banner) {
          return h.response({ isError: true, message: 'Looks invalid banner ID' }).code(404);
        }

        await banner.update(payload);

        return h.response({ isError: false, message: 'Banner updated successfully', data: banner.get({ plain: true }) });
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
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: bannerParamValidator,
        payload: bannerPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              bannerId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              imageurl: Joi.string().allow(null).empty('').optional(),
              language: Joi.string().allow(null).empty('').optional(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          404: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryBanner;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};

        const countQuery = Banner.count({
          distinct: true,
          where: where,
        });

        const rowsQuery = Banner.findAll({
          attributes: ['bannerId', 'title', 'imageurl', 'language', 'createdAt', 'updatedAt'],
          where: where,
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
      description: 'List of all Banners',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'admin'] }],
      },
      validate: {
        query: bannerQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                bannerId: Joi.number(),
                title: Joi.string().allow(null).empty('').optional(),
                imageurl: Joi.string().allow(null).empty('').optional(),
                language: Joi.string().allow(null).empty('').optional(),
                createdAt: Joi.date(),
              }).unknown(),
            ),
            total: Joi.number(),
            page: Joi.number(),
            pageSize: Joi.number(),
            isError: Joi.bool(),
          }),
          500: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
];
