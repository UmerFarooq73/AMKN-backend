import * as Path from 'path';
import { ServerRoute } from '@hapi/hapi';
import Joi from 'joi';
import { DataDeletionRequest } from '../../../models/deleteRequest';
import { User } from '../../../models/user';
import { Op } from 'sequelize';

export const supportRoutes: ServerRoute[] = [
  {
    method: 'GET',
    path: '/data-deletion',
    options: {
      auth: false,
      handler: async (request, h) => {
        try {
          const filePath = Path.join(
            __dirname,
            '..',
            '..',
            '..', // up three levels
            'public',
            'data-deletion.html',
          );

          const response = h.file(filePath);
          return response.type('text/html');
        } catch (error) {
          console.error('Error serving data deletion page:', error);
          return h.response('Error loading page').code(500);
        }
      },
    },
  },
  {
    method: 'GET',
    path: '/privacy-policy',
    options: {
      auth: false,
      handler: async (request, h) => {
        try {
          const filePath = Path.join(
            __dirname,
            '..',
            '..',
            '..', // up three levels
            'public',
            'privacy-policy.html',
          );

          const response = h.file(filePath);
          return response.type('text/html');
        } catch (error) {
          console.error('Error serving privacy policy page:', error);
          return h.response('Error loading page').code(500);
        }
      },
    },
  },
  {
    method: 'POST',
    path: '/data-deletion-request',
    options: {
      auth: false,
      payload: {
        multipart: true, // Enable multipart/form-data parsing
        output: 'data', // Parse the data into an object
        parse: true, // Automatically parse the payload
      },
      validate: {
        payload: Joi.object({
          fullName: Joi.string().required(),
          address: Joi.string().required(),
          phoneNumber: Joi.string().required(),
          email: Joi.string().email().required(),
          reason: Joi.string().required(),
          processedData: Joi.string().required(),
          signature: Joi.string().required(),
        }),
      },
      handler: async (request, h) => {
        try {
          const formData: any = request.payload;

          const user = await User.findOne({
            where: {
              [Op.or]: [{ email: formData.email }, { userName: formData.email }],
            },
          });
          if (!user) {
            return h.response({ error: 'Email does not exists' }).code(404);
          }

          const existingRequest = await DataDeletionRequest.findOne({
            where: { email: formData.email },
          });
          if (existingRequest) {
            return h.response({ error: 'You have already submitted a data deletion request' }).code(400);
          }

          const deletionRequest = await DataDeletionRequest.create(formData as any);
          return h
            .response({
              message: 'Data deletion request submitted successfully',
              requestId: deletionRequest.id,
            })
            .code(200);
        } catch (error) {
          console.error('Error processing data deletion request:', error);
          return h.response({ error: 'Error processing data deletion request' }).code(500);
        }
      },
    },
  },
];
