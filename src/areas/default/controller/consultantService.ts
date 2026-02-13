import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { BaseError, Op, Sequelize } from 'sequelize';
import { IConsultantService, IQueryConsultantService } from './../interface/consultantService';
import { consultantServiceParamValidator, consultantServicePayloadValidator, consultantServiceQueryValidator } from './../validator/consultantService';

import { ConsultantService } from './../../../models/consultantService';

const Joi = require('joi');
export const ConsultantServiceRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryConsultantService;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.consultantServiceId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = ConsultantService.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = ConsultantService.findAll({
          attributes: [
            [Sequelize.col('ConsultantService.consultant_service_id'), 'consultantServiceId'],
            [Sequelize.col('ConsultantService.service_id'), 'serviceId'],
            [Sequelize.literal(`CAST((SELECT "service".name FROM services as "service" WHERE "service".service_id = "ConsultantService".service_id) AS VARCHAR)`), 'serviceLabel'],
            [Sequelize.col('ConsultantService.consultant_id'), 'consultantId'],
            [
              Sequelize.literal(
                `CAST((SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "ConsultantService".consultant_id) AS VARCHAR)`,
              ),
              'consultantLabel',
            ],
            [Sequelize.literal('CAST("ConsultantService".consultant_service_id AS VARCHAR)'), 'consultantServiceLabel'],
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
      description: 'List of all ConsultantService',
      // auth: {
      //   strategies: ['jwt'],
      //   access: [{ scope: ['user'] }],
      // },
      validate: {
        query: consultantServiceQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                consultantServiceId: Joi.number().required(),
                serviceId: Joi.number().required(),
                serviceLabel: Joi.string().required(),
                consultantId: Joi.number().required(),
                consultantLabel: Joi.string().required(),
                consultantServiceLabel: Joi.string(),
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
        const params = request.query as IQueryConsultantService;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.consultantServiceId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await ConsultantService.findAll({
          where: where,
          attributes: [
            [Sequelize.col('ConsultantService.consultant_service_id'), 'value'],
            [Sequelize.col('consultant_service_id'), 'label'],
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
      description: 'List of all ConsultantService for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: consultantServiceQueryValidator,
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
        const payload = request.payload as IConsultantService;

        const consultantService = await ConsultantService.create(payload);

        return h.response({ isError: false, message: 'ConsultantService has been created successfully.', data: consultantService.get({ plain: true }) }).code(201);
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
      description: 'Add ConsultantService',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: consultantServicePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              consultantServiceId: Joi.number().required(),
              serviceId: Joi.number().required(),
              consultantId: Joi.number().required(),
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
    path: '/{consultantServiceId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const consultantService = await ConsultantService.findOne({
          attributes: [
            [Sequelize.col('ConsultantService.service_id'), 'serviceId'],
            [Sequelize.col('ConsultantService.consultant_id'), 'consultantId'],
            [Sequelize.col('ConsultantService.consultant_service_id'), 'consultantServiceId'],
          ],
          where: {
            consultantServiceId: request.params.consultantServiceId,
            ...where,
          },
        });

        if (!consultantService) {
          return h.response({ isError: true, message: 'Invalid consultantService ID' }).code(404);
        }

        return h.response(consultantService.get({ plain: true }));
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
      description: 'Get consultantService By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: consultantServiceParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            consultantServiceId: Joi.number().required(),
            serviceId: Joi.number().required(),
            consultantId: Joi.number().required(),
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
    path: '/{consultantServiceId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IConsultantService;

        let where: any = {};

        const consultantService = await ConsultantService.findOne({
          where: {
            consultantServiceId: request.params.consultantServiceId,
            ...where,
          },
        });

        if (!consultantService) {
          return h.response({ isError: true, message: 'Looks invalid consultantService ID' }).code(404);
        }

        await consultantService.update(payload);

        return h.response({ isError: false, message: 'ConsultantService updated successfully', data: consultantService.get({ plain: true }) });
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
      description: 'Update ConsultantService By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: consultantServiceParamValidator,
        payload: consultantServicePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              consultantServiceId: Joi.number().required(),
              serviceId: Joi.number().required(),
              consultantId: Joi.number().required(),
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
    path: '/detail/{consultantServiceId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const consultantService = await ConsultantService.findOne({
          attributes: [
            [Sequelize.col('ConsultantService.consultant_service_id'), 'consultantServiceId'],
            [Sequelize.col('ConsultantService.service_id'), 'serviceId'],
            [Sequelize.col('ConsultantService.consultant_id'), 'consultantId'],
            [Sequelize.literal('(SELECT "service".name FROM services as "service" WHERE "service".service_id = "ConsultantService".service_id)'), 'ServiceLabel'],
            [
              Sequelize.literal('(SELECT "consultant".consultant_id FROM consultants as "consultant" WHERE "consultant".consultant_id = "ConsultantService".consultant_id)'),
              'ConsultantLabel',
            ],
          ],
          where: {
            consultantServiceId: request.params.consultantServiceId,
            ...where,
          },
          include: [...include],
        });

        if (!consultantService) {
          return h.response({ isError: true, message: 'Invalid consultantService ID' }).code(404);
        }

        return h.response(consultantService.get({ plain: true }));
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
      description: 'Get consultantService By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: consultantServiceParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            consultantServiceId: Joi.number().required(),
            serviceId: Joi.number().required(),
            serviceLabel: Joi.string().required(),
            consultantId: Joi.number().required(),
            consultantLabel: Joi.string().required(),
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
    path: '/{consultantServiceId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const consultantService = await ConsultantService.findOne({
          where: {
            consultantServiceId: request.params.consultantServiceId,
            ...where,
          },
        });

        if (!consultantService) {
          return h.response({ isError: true, message: 'Invalid consultantService ID' }).code(404);
        }

        await consultantService.destroy();

        return h.response({ isError: false, message: 'consultantService Deleted Successfully' }).code(202);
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
      description: 'Delete consultantService By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: consultantServiceParamValidator,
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
