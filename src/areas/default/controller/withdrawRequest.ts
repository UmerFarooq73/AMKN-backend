import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { IWithdrawRequest } from './../interface/walletTransaction';
import { withdrawRequestQueryValidator } from './../validator/walletTransaction';

import sanitizeInput from './../../../util/sanitizeInput';
import { WithdrawRequest } from './../../../models/withDrawRequest';

const Joi = require('joi');
export const WithdrawRequestRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IWithdrawRequest;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.walletTransactionId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        if (params.status) {
          where.status = { [Op.eq]: params.status }; // Exact match for status
        }
        if (params.consultantId) {
          where.consultantId = { [Op.eq]: params.consultantId }; // Exact match for consultantId
        }

        const sortOrder = params.sortOrder ? params.sortOrder : 'created_at'; // Default sort field
        const sortDirection = params.sortDirection === 'DESC' ? 'DESC' : 'ASC';

        const countQuery = WithdrawRequest.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = WithdrawRequest.findAll({
          attributes: [
            [Sequelize.col('WithdrawRequest."withdraw_request_id"'), 'withdrawRequestId'],
            [Sequelize.col('WithdrawRequest."consultant_id"'), 'consultantId'],
            [Sequelize.col('WithdrawRequest.comment'), 'comment'],
            [Sequelize.col('WithdrawRequest.status'), 'status'],
            [Sequelize.col('WithdrawRequest.amount'), 'amount'],
            [Sequelize.col('WithdrawRequest.created_at'), 'createdAt'],
          ],
          where: where, // Assuming `where` is properly defined elsewhere
          include: [...include], // Assuming `include` is properly defined elsewhere
          offset: Number(curPage) * Number(pageSize),
          limit: Number(pageSize),
          order: [[Sequelize.col(`WithdrawRequest.${sortOrder}`), sortDirection]], // Assuming `sortOrder` and `sortDirection` are properly defined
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
      description: 'List of all Withdraw Request',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        query: withdrawRequestQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                withdrawRequestId: Joi.number().required(),
                consultantId: Joi.number().allow(null).optional(),
                comment: Joi.string().allow(null).empty('').optional(),
                status: Joi.string().allow(null).empty('').optional(),
                amount: Joi.number().required(),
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
