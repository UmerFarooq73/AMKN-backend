import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { BaseError } from 'sequelize';
import { FAQ } from '../../../models/faq';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
const Joi = require('joi');

export const FaqRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: (Request & { auth: { credentials: { role: { roleId: number } } } }) | any, h: ResponseToolkit) => {
      try {
        if (!request?.auth?.credentials?.role?.roleId) {
          return h.response({ isError: true, message: 'No FAQs found for the specified role' }).code(404);
        }
        const roleId = request?.auth?.credentials?.role?.roleId;

        // Fetch FAQs associated with the provided roleId
        const faqs = await FAQ.findAll({
          where: { roleId },
        });

        return h.response({ faqs }).code(200);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name}, ${errors && errors.map((x) => x.message).join(', ')}`;
        }
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching FAQs.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get FAQs by Role ID will get role id from token',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin', 'consultant', 'customer'] }],
      },
      validate: {},
      response: {
        status: {
          200: Joi.object().unknown(),
          404: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },
];
