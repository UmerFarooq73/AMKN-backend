import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { ICustomerInterest, IQueryCustomerInterest } from './../interface/customerInterest';
import { customerInterestQueryValidator, customerInterestPayloadValidator, customerInterestParamValidator } from './../validator/customerInterest';

import sanitizeInput from './../../../util/sanitizeInput';
import { CustomerInterest } from './../../../models/customerInterest';

const Joi = require('joi');
export const CustomerInterestRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryCustomerInterest;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.customerInterestId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = CustomerInterest.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = CustomerInterest.findAll({
          attributes: [
            [Sequelize.col('CustomerInterest.customer_interest_id'), 'customerInterestId'],
            [Sequelize.col('CustomerInterest.customer_id'), 'customerId'],
            [
              Sequelize.literal(`CAST((SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "CustomerInterest".customer_id) AS VARCHAR)`),
              'customerLabel',
            ],
            [Sequelize.col('CustomerInterest.service_id'), 'serviceId'],
            [Sequelize.literal(`CAST((SELECT "service".name FROM services as "service" WHERE "service".service_id = "CustomerInterest".service_id) AS VARCHAR)`), 'serviceLabel'],
            [Sequelize.literal('CAST("CustomerInterest".customer_interest_id AS VARCHAR)'), 'customerInterestLabel'],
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
      description: 'List of all CustomerInterest',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: customerInterestQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                customerInterestId: Joi.number().required(),
                customerId: Joi.number().required(),
                customerLabel: Joi.string().required(),
                serviceId: Joi.number().required(),
                serviceLabel: Joi.string().required(),
                customerInterestLabel: Joi.string(),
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
        const params = request.query as IQueryCustomerInterest;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.customerInterestId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await CustomerInterest.findAll({
          where: where,
          attributes: [
            [Sequelize.col('CustomerInterest.customer_interest_id'), 'value'],
            [Sequelize.col('customer_interest_id'), 'label'],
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
      description: 'List of all CustomerInterest for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: customerInterestQueryValidator,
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
        const payload = request.payload as ICustomerInterest;

        const customerInterest = await CustomerInterest.create(payload);

        return h.response({ isError: false, message: 'CustomerInterest has been created successfully.', data: customerInterest.get({ plain: true }) }).code(201);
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
      description: 'Add CustomerInterest',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: customerInterestPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              customerInterestId: Joi.number().required(),
              customerId: Joi.number().required(),
              serviceId: Joi.number().required(),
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
    path: '/{customerInterestId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const customerInterest = await CustomerInterest.findOne({
          attributes: [
            [Sequelize.col('CustomerInterest.customer_interest_id'), 'customerInterestId'],
            [Sequelize.col('CustomerInterest.customer_id'), 'customerId'],
            [Sequelize.col('CustomerInterest.service_id'), 'serviceId'],
          ],
          where: {
            customerInterestId: request.params.customerInterestId,
            ...where,
          },
        });

        if (!customerInterest) {
          return h.response({ isError: true, message: 'Invalid customerInterest ID' }).code(404);
        }

        return h.response(customerInterest.get({ plain: true }));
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
      description: 'Get customerInterest By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: customerInterestParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            customerInterestId: Joi.number().required(),
            customerId: Joi.number().required(),
            serviceId: Joi.number().required(),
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
    path: '/{customerInterestId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as ICustomerInterest;

        let where: any = {};

        const customerInterest = await CustomerInterest.findOne({
          where: {
            customerInterestId: request.params.customerInterestId,
            ...where,
          },
        });

        if (!customerInterest) {
          return h.response({ isError: true, message: 'Looks invalid customerInterest ID' }).code(404);
        }

        await customerInterest.update(payload);

        return h.response({ isError: false, message: 'CustomerInterest updated successfully', data: customerInterest.get({ plain: true }) });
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
      description: 'Update CustomerInterest By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: customerInterestParamValidator,
        payload: customerInterestPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              customerInterestId: Joi.number().required(),
              customerId: Joi.number().required(),
              serviceId: Joi.number().required(),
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
    path: '/detail/{customerInterestId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const customerInterest = await CustomerInterest.findOne({
          attributes: [
            [Sequelize.col('CustomerInterest.customer_interest_id'), 'customerInterestId'],
            [Sequelize.col('CustomerInterest.customer_id'), 'customerId'],
            [Sequelize.col('CustomerInterest.service_id'), 'serviceId'],
            [Sequelize.literal('(SELECT "customer".customer_id FROM customers as "customer" WHERE "customer".customer_id = "CustomerInterest".customer_id)'), 'CustomerLabel'],
            [Sequelize.literal('(SELECT "service".name FROM services as "service" WHERE "service".service_id = "CustomerInterest".service_id)'), 'ServiceLabel'],
          ],
          where: {
            customerInterestId: request.params.customerInterestId,
            ...where,
          },
          include: [...include],
        });

        if (!customerInterest) {
          return h.response({ isError: true, message: 'Invalid customerInterest ID' }).code(404);
        }

        return h.response(customerInterest.get({ plain: true }));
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
      description: 'Get customerInterest By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: customerInterestParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            customerInterestId: Joi.number().required(),
            customerId: Joi.number().required(),
            customerLabel: Joi.string().required(),
            serviceId: Joi.number().required(),
            serviceLabel: Joi.string().required(),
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
    path: '/{customerInterestId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const customerInterest = await CustomerInterest.findOne({
          where: {
            customerInterestId: request.params.customerInterestId,
            ...where,
          },
        });

        if (!customerInterest) {
          return h.response({ isError: true, message: 'Invalid customerInterest ID' }).code(404);
        }

        await customerInterest.destroy();

        return h.response({ isError: false, message: 'customerInterest Deleted Successfully' }).code(202);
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
      description: 'Delete customerInterest By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: customerInterestParamValidator,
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
