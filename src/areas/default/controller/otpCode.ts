import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IOtpCode, IQueryOtpCode } from './../interface/otpCode';
import { otpCodeQueryValidator, otpCodePayloadValidator, otpCodeParamValidator } from './../validator/otpCode';

import sanitizeInput from './../../../util/sanitizeInput';
import { OtpCode } from './../../../models/otpCode';
import { phoneNumberJoiObject } from '../../../constants';

const Joi = require('joi');
export const OtpCodeRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryOtpCode;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.otpCodeId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = OtpCode.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = OtpCode.findAll({
          attributes: [
            [Sequelize.col('OtpCode.otp_code_id'), 'otpCodeId'],
            [Sequelize.col('OtpCode.phone_number'), 'phoneNumber'],
            [Sequelize.col('OtpCode.email'), 'email'],
            [Sequelize.col('OtpCode.otp_code'), 'otpCode'],
            [Sequelize.col('OtpCode.expire_at'), 'expireAt'],
            [Sequelize.literal('CAST("OtpCode".otp_code_id AS VARCHAR)'), 'otpCodeLabel'],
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
      description: 'List of all OtpCode',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: otpCodeQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                otpCodeId: Joi.number().required(),
                phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
                email: Joi.string().allow(null).empty('').optional(),
                otpCode: Joi.string().allow(null).empty('').optional(),
                expireAt: Joi.string().required(),
                otpCodeLabel: Joi.string(),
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
    path: '',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IOtpCode;

        const otpCode = await OtpCode.create(payload);

        return h.response({ isError: false, message: 'OtpCode has been created successfully.', data: otpCode.get({ plain: true }) }).code(201);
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
      description: 'Add OtpCode',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        payload: otpCodePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              otpCodeId: Joi.number().required(),
              phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
              email: Joi.string().allow(null).empty('').optional(),
              otpCode: Joi.string().allow(null).empty('').optional(),
              expireAt: Joi.string().required(),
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
    path: '/{otpCodeId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const otpCode = await OtpCode.findOne({
          attributes: [
            [Sequelize.col('OtpCode.phone_number'), 'phoneNumber'],
            [Sequelize.col('OtpCode.otp_code_id'), 'otpCodeId'],
            [Sequelize.col('OtpCode.otp_code'), 'otpCode'],
            [Sequelize.col('OtpCode.email'), 'email'],
            [Sequelize.col('OtpCode.expire_at'), 'expireAt'],
          ],
          where: {
            otpCodeId: request.params.otpCodeId,
            ...where,
          },
        });

        if (!otpCode) {
          return h.response({ isError: true, message: 'Invalid otpCode ID' }).code(404);
        }

        return h.response(otpCode.get({ plain: true }));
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
      description: 'Get otpCode By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: otpCodeParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            otpCodeId: Joi.number().required(),
            phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
            email: Joi.string().allow(null).empty('').optional(),
            otpCode: Joi.string().allow(null).empty('').optional(),
            expireAt: Joi.string().required(),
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
    path: '/{otpCodeId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IOtpCode;

        let where: any = {};

        const otpCode = await OtpCode.findOne({
          where: {
            otpCodeId: request.params.otpCodeId,
            ...where,
          },
        });

        if (!otpCode) {
          return h.response({ isError: true, message: 'Looks invalid otpCode ID' }).code(404);
        }

        await otpCode.update(payload);

        return h.response({ isError: false, message: 'OtpCode updated successfully', data: otpCode.get({ plain: true }) });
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
      description: 'Update OtpCode By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: otpCodeParamValidator,
        payload: otpCodePayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              otpCodeId: Joi.number().required(),
              phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
              email: Joi.string().allow(null).empty('').optional(),
              otpCode: Joi.string().allow(null).empty('').optional(),
              expireAt: Joi.string().required(),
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
    path: '/detail/{otpCodeId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const otpCode = await OtpCode.findOne({
          attributes: [
            [Sequelize.col('OtpCode.otp_code_id'), 'otpCodeId'],
            [Sequelize.col('OtpCode.phone_number'), 'phoneNumber'],
            [Sequelize.col('OtpCode.email'), 'email'],
            [Sequelize.col('OtpCode.otp_code'), 'otpCode'],
            [Sequelize.col('OtpCode.expire_at'), 'expireAt'],
          ],
          where: {
            otpCodeId: request.params.otpCodeId,
            ...where,
          },
          include: [...include],
        });

        if (!otpCode) {
          return h.response({ isError: true, message: 'Invalid otpCode ID' }).code(404);
        }

        return h.response(otpCode.get({ plain: true }));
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
      description: 'Get otpCode By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: otpCodeParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            otpCodeId: Joi.number().required(),
            phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
            email: Joi.string().allow(null).empty('').optional(),
            otpCode: Joi.string().allow(null).empty('').optional(),
            expireAt: Joi.string().required(),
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
    path: '/{otpCodeId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const otpCode = await OtpCode.findOne({
          where: {
            otpCodeId: request.params.otpCodeId,
            ...where,
          },
        });

        if (!otpCode) {
          return h.response({ isError: true, message: 'Invalid otpCode ID' }).code(404);
        }

        await otpCode.destroy();

        return h.response({ isError: false, message: 'otpCode Deleted Successfully' }).code(202);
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
      description: 'Delete otpCode By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: otpCodeParamValidator,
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
