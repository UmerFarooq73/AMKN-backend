import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IService, IQueryService } from './../interface/service';
import { serviceQueryValidator, servicePayloadValidator, serviceParamValidator } from './../validator/service';

import sanitizeInput from './../../../util/sanitizeInput';
import { Service } from './../../../models/service';

const Joi = require('joi');
export const ServiceRoutes: ServerRoute[] = [
{
  path: '',
  method: 'GET',
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      console.log('🔵 Services GET handler called');
      
      const page = Math.max(Number(request.query.page || 1), 1);
      const pageSize = Math.max(Number(request.query.pageSize || 20), 1);
      const level = request.query.level ? Number(request.query.level) : undefined;
      const parentId = request.query.parentId ? Number(request.query.parentId) : undefined;

      const where: any = {};
      if (level !== undefined) where.level = level;
      if (parentId !== undefined) where.parentId = parentId;

      const total = await Service.count({ 
        where,
        distinct: true 
      });

      const offset = (page - 1) * pageSize;

      const rows = await Service.findAll({
        where,
        include: [
          {
            model: Service,
            as: 'parent',
            attributes: ['serviceId', 'name', 'nameAr'],
            required: false,
          },
        ],
        offset: offset,
        limit: pageSize,
        order: [['serviceId', 'ASC']],
        subQuery: false,
      });

      const results = rows.map((row) => {
        const plain: any = row.get({ plain: true });
        if (plain.parent) {
          plain.parentName = plain.parent.name;
          plain.parentNameAr = plain.parent.nameAr;
        }
        delete plain.parent;
        return plain;
      });

      return h.response({
        results,
        total,
        page: page,
        pageSize,
        isError: false,
      });
    } catch (err: any) {
      console.error('🔴 Error in services handler:', err);
      return h.response({
        isError: true,
        message: err.message,
        errorDetails: process.env.ENVIRONMENT === 'development' ? err.stack : {},
      }).code(500);
    }
  },
  options: {
    description: 'Get all services',
    auth:false,
  },
},

{
    path: '/detail/{serviceId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const service = await Service.findOne({
          attributes: [
            [Sequelize.col('Service.service_id'), 'serviceId'],
            [Sequelize.col('Service.name'), 'name'],
            [Sequelize.col('Service.level'), 'level'],
            [Sequelize.col('Service.parent_id'), 'parentId'],
            [Sequelize.col('Service.icon'), 'icon'],
            [Sequelize.literal('(SELECT "service".name FROM services as "service" WHERE "service".service_id = "Service".parent_id)'), 'ServiceLabel'],
          ],
          where: {
            serviceId: request.params.serviceId,
            ...where,
          },
          include: [...include],
        });

        if (!service) {
          return h.response({ isError: true, message: 'Invalid service ID' }).code(404);
        }

        return h.response(service.get({ plain: true }));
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
      description: 'Get service By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: serviceParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            serviceId: Joi.number().required(),
            name: Joi.string().required(),
            level: Joi.number().allow(null).optional(),
            parentId: Joi.number().allow(null).optional(),
            serviceLabel: Joi.string().allow(null).optional(),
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
    path: '/select',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryService;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.serviceId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Service.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Service.service_id'), 'value'],
            [Sequelize.col('name'), 'label'],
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
      description: 'List of all Service for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        query: serviceQueryValidator,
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
        const payload = request.payload as IService;

        const service = await Service.create(payload as any);

        return h.response({ isError: false, message: 'Service has been created successfully.', data: service.get({ plain: true }) }).code(201);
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
      description: 'Add Service',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: servicePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              serviceId: Joi.number().required(),
              name: Joi.string().required(),
              level: Joi.number().allow(null).optional(),
              parentId: Joi.number().allow(null).optional(),
              icon: Joi.string().allow(null).empty('').optional(),
              serviceCount: Joi.number(),
              service_1Count: Joi.number(),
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
  path: '/{serviceId}',
  method: 'GET',
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const service = await Service.findOne({
        where: {
          serviceId: Number(request.params.serviceId),
        },
        include: [
          {
            model: Service,
            as: 'parent',
            attributes: ['serviceId', 'name', 'nameAr'],
          },
        ],
      });

      if (!service) {
        return h.response({ isError: true, message: 'Invalid service ID' }).code(404);
      }

      return h.response(service.get({ plain: true }));
    } catch (err: any) {
      return h.response({
        isError: true,
        message: err.message,
        errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
      }).code(500);
    }
  },
},

  {
    path: '/{serviceId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IService;

        let where: any = {};

        const service = await Service.findOne({
          where: {
            serviceId: request.params.serviceId,
            ...where,
          },
        });

        if (!service) {
          return h.response({ isError: true, message: 'Looks invalid service ID' }).code(404);
        }

        await service.update(payload);

        return h.response({ isError: false, message: 'Service updated successfully', data: service.get({ plain: true }) });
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
      description: 'Update Service By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: serviceParamValidator,
        payload: servicePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              serviceId: Joi.number().required(),
              name: Joi.string().required(),
              level: Joi.number().allow(null).optional(),
              parentId: Joi.number().allow(null).optional(),
              icon: Joi.string().allow(null).empty('').optional(),
              serviceCount: Joi.number(),
              service_1Count: Joi.number(),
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
    path: '/{serviceId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const service = await Service.findOne({
          where: {
            serviceId: request.params.serviceId,
            ...where,
          },
        });

        if (!service) {
          return h.response({ isError: true, message: 'Invalid service ID' }).code(404);
        }

        await service.destroy();

        return h.response({ isError: false, message: 'service Deleted Successfully' }).code(202);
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
      description: 'Delete service By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: serviceParamValidator,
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
