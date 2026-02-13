import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IRole, IQueryRole } from './../interface/role';
import { roleQueryValidator, rolePayloadValidator, roleParamValidator } from './../validator/role';

import sanitizeInput from './../../../util/sanitizeInput';
import { Role } from './../../../models/role';

const Joi = require('joi');
export const RoleRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryRole;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.roleId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = Role.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Role.findAll({
          attributes: [
            [Sequelize.col('Role.role_id'), 'roleId'],
            [Sequelize.col('Role.title'), 'title'],
            [Sequelize.literal('(SELECT COUNT(*) FROM users WHERE users.role_id = "Role".role_id)'), 'roleCount'],
            [Sequelize.literal('CAST("Role".role_id AS VARCHAR)'), 'roleLabel'],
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
      description: 'List of all Role',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: roleQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                roleId: Joi.number().required(),
                title: Joi.string().allow(null).empty('').optional(),
                roleCount: Joi.number(),
                roleLabel: Joi.string(),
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
        const params = request.query as IQueryRole;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.roleId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Role.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Role.role_id'), 'value'],
            [Sequelize.col('role_id'), 'label'],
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
      description: 'List of all Role for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: roleQueryValidator,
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
        const payload = request.payload as IRole;

        const role = await Role.create(payload);

        return h.response({ isError: false, message: 'Role has been created successfully.', data: role.get({ plain: true }) }).code(201);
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
      description: 'Add Role',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: rolePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              roleId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              roleCount: Joi.number(),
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
    path: '/{roleId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const role = await Role.findOne({
          attributes: [
            [Sequelize.col('Role.role_id'), 'roleId'],
            [Sequelize.col('Role.title'), 'title'],
          ],
          where: {
            roleId: request.params.roleId,
            ...where,
          },
        });

        if (!role) {
          return h.response({ isError: true, message: 'Invalid role ID' }).code(404);
        }

        return h.response(role.get({ plain: true }));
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
      description: 'Get role By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: roleParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            roleId: Joi.number().required(),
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
    path: '/{roleId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IRole;

        let where: any = {};

        const role = await Role.findOne({
          where: {
            roleId: request.params.roleId,
            ...where,
          },
        });

        if (!role) {
          return h.response({ isError: true, message: 'Looks invalid role ID' }).code(404);
        }

        await role.update(payload);

        return h.response({ isError: false, message: 'Role updated successfully', data: role.get({ plain: true }) });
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
      description: 'Update Role By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: roleParamValidator,
        payload: rolePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              roleId: Joi.number().required(),
              title: Joi.string().allow(null).empty('').optional(),
              roleCount: Joi.number(),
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
    path: '/detail/{roleId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const role = await Role.findOne({
          attributes: [
            [Sequelize.col('Role.role_id'), 'roleId'],
            [Sequelize.col('Role.title'), 'title'],
          ],
          where: {
            roleId: request.params.roleId,
            ...where,
          },
          include: [...include],
        });

        if (!role) {
          return h.response({ isError: true, message: 'Invalid role ID' }).code(404);
        }

        return h.response(role.get({ plain: true }));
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
      description: 'Get role By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: roleParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            roleId: Joi.number().required(),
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
    path: '/{roleId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const role = await Role.findOne({
          where: {
            roleId: request.params.roleId,
            ...where,
          },
        });

        if (!role) {
          return h.response({ isError: true, message: 'Invalid role ID' }).code(404);
        }

        await role.destroy();

        return h.response({ isError: false, message: 'role Deleted Successfully' }).code(202);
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
      description: 'Delete role By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: roleParamValidator,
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
