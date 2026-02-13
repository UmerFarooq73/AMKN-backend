import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { SystemConfiguration } from '../../../models/systemConfiguration';

const Joi = require('joi');
export const configurationRoutes: ServerRoute[] = [
  {
    path: '/bulk',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload;

        if (typeof payload === 'object' && payload !== null && 'configurations' in payload) {
          const configurations = (payload as { configurations: any }).configurations; // Cast to expected shape

          if (!Array.isArray(configurations) || configurations.length === 0) {
            return h
              .response({
                message: 'An array of configurations is required',
                isError: true,
              })
              .code(400);
          }
          const invalidEntry = configurations.find((config) => !config.configKey || !config.value);
          if (invalidEntry) {
            return h
              .response({
                message: 'Each configuration must have configKey and value',
                isError: true,
              })
              .code(400);
          }

          const newConfigurations = await SystemConfiguration.bulkCreate(configurations, {
            updateOnDuplicate: ['value'],
          });

          return h
            .response({
              isError: false,
              message: 'Configurations saved successfully.',
              data: { configurations: newConfigurations.map((config) => config.get({ plain: true })) },
            })
            .code(200);
        } else {
          return h
            .response({
              message: 'Invalid payload format',
              isError: true,
            })
            .code(400);
        }
      } catch (err: any) {
        // Error handling
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name}, ${errors.map((x) => x.message).join(', ')}`;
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
      description: 'Create or Update System Configuration',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'admin'] }],
      },
      validate: {
        //payload: customerPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({}).unknown(),
          }),
          400: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.boolean().optional(),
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
        const params = request.query;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};

        // Dynamic filters from query parameters
        if (params.configId) {
          where.configId = params.configId;
        }
        if (params.configKey) {
          where.configKey = {
            [Op.like]: `%${params.configKey}%`, // Example of a partial match for configKey
          };
        }
        if (params.value) {
          where.value = {
            [Op.like]: `%${params.value}%`, // Example of a partial match for value
          };
        }

        // Query for counting total results with filters
        const countQuery = SystemConfiguration.count({
          distinct: true,
          where,
        });

        // Query for fetching rows with filters, pagination, and include array
        const rowsQuery = SystemConfiguration.findAll({
          where,
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
        });

        // Execute queries in parallel
        const [count, rows] = await Promise.all([countQuery, rowsQuery]);

        // Transform rows to plain objects
        const plainRows = rows.map((row) => row.get({ plain: true }));

        return h.response({
          results: plainRows,
          total: count,
          page: curPage,
          pageSize,
          isError: false,
        });
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors.map((x) => x.message).join(', ')}`;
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
      description: 'List of all Role configurations with filters',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        // Uncomment when `roleQueryValidator` is implemented for query validation
        // query: roleQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                configId: Joi.number().required(),
                configKey: Joi.string().allow(null).optional(),
                value: Joi.string().allow(null).optional(),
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
];
