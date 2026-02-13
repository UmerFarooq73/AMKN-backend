import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IUser, IQueryUser } from './../interface/user';
import { userQueryValidator, userPayloadValidator, userParamValidator } from './../validator/user';
import { generateToken, hashPassword, verifyPassword } from '../../../service/auth';

import sanitizeInput from './../../../util/sanitizeInput';
import { User } from './../../../models/user';
import { phoneNumberJoiObject } from '../../../constants';

const Joi = require('joi');
export const UserRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',

    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryUser;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.userId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = User.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = User.findAll({
          attributes: [
            [Sequelize.col('User.user_id'), 'userId'],
            [Sequelize.col('User.status'), 'status'],
            [Sequelize.col('User.user_name'), 'user_name'],
            [Sequelize.col('User.password'), 'password'],
            [Sequelize.col('User.phone_number'), 'phoneNumber'],
            [Sequelize.col('User.full_name'), 'fullName'],
            [Sequelize.col('User.role_id'), 'roleId'],
            [Sequelize.literal(`CAST((SELECT "role".role_id FROM roles as "role" WHERE "role".role_id = "User".role_id) AS VARCHAR)`), 'roleLabel'],
            [Sequelize.col('User.is_login'), 'isLogin'],
            [Sequelize.col('User.is_notification'), 'isNotification'],
            [Sequelize.col('User.last_login'), 'lastLogin'],
            [Sequelize.literal('(SELECT COUNT(*) FROM consultants WHERE consultants.user_id = "User".user_id)'), 'userCount'],
            [Sequelize.literal('(SELECT COUNT(*) FROM user_languages WHERE user_languages.user_id = "User".user_id)'), 'user_1Count'],
            [Sequelize.literal('CAST("User".user_id AS VARCHAR)'), 'userLabel'],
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
      description: 'List of all User',
      auth: false,
      validate: {
        query: userQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                userId: Joi.number().required(),
                status: Joi.boolean().allow(null).optional(),
                userName: Joi.string().allow(null).empty('').optional(),
                password: Joi.string().required(),
                phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
                fullName: Joi.string().required(),
                roleId: Joi.number().allow(null).optional(),
                roleLabel: Joi.string().allow(null).optional(),
                isLogin: Joi.boolean().allow(null).optional(),
                isNotification: Joi.boolean().allow(null).optional(),
                lastLogin: Joi.any().allow(null).optional(),
                userCount: Joi.number(),
                user_1Count: Joi.number(),
                userLabel: Joi.string(),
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
        const params = request.query as IQueryUser;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.userId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await User.findAll({
          where: where,
          attributes: [
            [Sequelize.col('User.user_id'), 'value'],
            [Sequelize.col('user_id'), 'label'],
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
      description: 'List of all User for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: userQueryValidator,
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
        const payload = request.payload as IUser;

        // prepare defaults
        payload.isLogin = payload.isLogin ?? false;
        payload.status = payload.status ?? true;
        payload.isNotification = payload.isNotification ?? true;

        const user = await User.create(payload);

        return h.response({ isError: false, message: request.i18n.user_created, data: user.get({ plain: true }) }).code(201);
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
      description: 'Add User',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: userPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              userId: Joi.number().required(),
              status: Joi.boolean().allow(null).optional(),
              userName: Joi.string().allow(null).empty('').optional(),
              password: Joi.string().required(),
              phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
              firstName: Joi.string().required(),
              lastName: Joi.string().required(),
              roleId: Joi.number().allow(null).optional(),
              isLogin: Joi.boolean().allow(null).optional(),
              isNotification: Joi.boolean().allow(null).optional(),
              lastLogin: Joi.string().allow(null).optional(),
              userCount: Joi.number(),
              user_1Count: Joi.number(),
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
    path: '/{userId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const user = await User.findOne({
          attributes: [
            [Sequelize.col('User.first_name'), 'firstName'],
            [Sequelize.col('User.user_id'), 'userId'],
            [Sequelize.col('User.is_login'), 'isLogin'],
            [Sequelize.col('User.last_login'), 'lastLogin'],
            [Sequelize.col('User.user_name'), 'user_name'],
            [Sequelize.col('User.password'), 'password'],
            [Sequelize.col('User.status'), 'status'],
            [Sequelize.col('User.last_name'), 'lastName'],
            [Sequelize.col('User.is_notification'), 'isNotification'],
            [Sequelize.col('User.role_id'), 'roleId'],
            [Sequelize.col('User.phone_number'), 'phoneNumber'],
          ],
          where: {
            userId: request.params.userId,
            ...where,
          },
        });

        if (!user) {
          return h.response({ isError: true, message: request.i18n.invalid_user_id }).code(404);
        }

        return h.response(user.get({ plain: true }));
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
      description: 'Get user By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            userId: Joi.number().required(),
            status: Joi.boolean().allow(null).optional(),
            userName: Joi.string().allow(null).empty('').optional(),
            password: Joi.string().required(),
            phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
            firstName: Joi.string().required(),
            lastName: Joi.string().required(),
            roleId: Joi.number().allow(null).optional(),
            isLogin: Joi.boolean().allow(null).optional(),
            isNotification: Joi.boolean().allow(null).optional(),
            lastLogin: Joi.string().required(),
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
    path: '/{userId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IUser;

        let where: any = {};

        const user = await User.findOne({
          where: {
            userId: request.params.userId,
            ...where,
          },
        });

        if (!user) {
          return h.response({ isError: true, message: request.i18n.invalid_user_id }).code(404);
        }

        await user.update(payload);

        return h.response({ isError: false, message: request.i18n.user_updated, data: user.get({ plain: true }) });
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
      description: 'Update User By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userParamValidator,
        payload: userPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              userId: Joi.number().required(),
              status: Joi.boolean().allow(null).optional(),
              userName: Joi.string().allow(null).empty('').optional(),
              password: Joi.string().required(),
              phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
              firstName: Joi.string().required(),
              lastName: Joi.string().required(),
              roleId: Joi.number().allow(null).optional(),
              isLogin: Joi.boolean().allow(null).optional(),
              isNotification: Joi.boolean().allow(null).optional(),
              lastLogin: Joi.string().allow(null).optional(),
              userCount: Joi.number(),
              user_1Count: Joi.number(),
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
    path: '/detail/{userId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const user = await User.findOne({
          attributes: [
            [Sequelize.col('User.user_id'), 'userId'],
            [Sequelize.col('User.status'), 'status'],
            [Sequelize.col('User.user_name'), 'user_name'],
            [Sequelize.col('User.password'), 'password'],
            [Sequelize.col('User.phone_number'), 'phoneNumber'],
            [Sequelize.col('User.first_name'), 'firstName'],
            [Sequelize.col('User.last_name'), 'lastName'],
            [Sequelize.col('User.role_id'), 'roleId'],
            [Sequelize.col('User.is_login'), 'isLogin'],
            [Sequelize.col('User.is_notification'), 'isNotification'],
            [Sequelize.col('User.last_login'), 'lastLogin'],
            [Sequelize.literal('(SELECT "role".role_id FROM roles as "role" WHERE "role".role_id = "User".role_id)'), 'RoleLabel'],
          ],
          where: {
            userId: request.params.userId,
            ...where,
          },
          include: [...include],
        });

        if (!user) {
          return h.response({ isError: true, message: request.i18n.invalid_user_id }).code(404);
        }

        return h.response(user.get({ plain: true }));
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
      description: 'Get user By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            userId: Joi.number().required(),
            status: Joi.boolean().allow(null).optional(),
            userName: Joi.string().allow(null).empty('').optional(),
            password: Joi.string().required(),
            phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
            firstName: Joi.string().required(),
            lastName: Joi.string().required(),
            roleId: Joi.number().allow(null).optional(),
            roleLabel: Joi.string().allow(null).optional(),
            isLogin: Joi.boolean().allow(null).optional(),
            isNotification: Joi.boolean().allow(null).optional(),
            lastLogin: Joi.string().required(),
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
    path: '/{userId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const user = await User.findOne({
          where: {
            userId: request.params.userId,
            ...where,
          },
        });

        if (!user) {
          return h.response({ isError: true, message: request.i18n.invalid_user_id }).code(404);
        }

        await user.destroy();

        return h.response({ isError: false, message: 'user Deleted Successfully' }).code(202);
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
      description: 'Delete user By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: userParamValidator,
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
  {
    path: '/change-password',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { new_password, password } = request.payload as IUser;

        const { userId } = request.auth.credentials as { userId: number };

        const user = await User.findOne({
          where: {
            userId: userId,
          },
        });

        if (!user || !(await verifyPassword(password, user.password)).valid) {
          return h.response({ message: 'Invalid Current Password', isError: true }).code(400);
        }

        const { passwordHash } = await hashPassword(new_password);

        await user.update({ password: passwordHash });

        return h.response({ isError: false, message: request.i18n.password_changed }).code(200);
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
      description: 'Change user Password',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant', 'admin'] }],
      },
      validate: {
        payload: Joi.object({
          new_password: Joi.string().required(),
          password: Joi.string().required(),
        }),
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
