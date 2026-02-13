import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { ICustomer, IQueryCustomer } from './../interface/customer';
import { customerQueryValidator, customerPayloadValidator, customerParamValidator } from './../validator/customer';
import { CustomerInterest } from './../../../models/customerInterest';
import { User } from '../../../models/user';
import { Customer } from '../../../models/customer';
import { UserLanguage } from '../../../models/userLanguage';

const Joi = require('joi');
export const RequestRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as ICustomer;

        const { userId } = request.auth.credentials as { userId: number };
        // Check if the user exists
        const existingUser = await User.findOne({
          where: {
            userId: userId,
          },
        });

        if (!existingUser) {
          return h
            .response({
              message: 'User not found',
              isError: true,
            })
            .code(400);
        }

        // Update user details
        await existingUser.update({
          firstName: payload.firstName,
          lastName: payload.lastName,
          isNotification: payload.isNotification,
        });

        // Check if the customer exists
        let customer = await Customer.findOne({
          where: {
            userId: userId,
          },
        });

        if (customer) {
          // If customer exists, update the record
          await customer.update({
            accountType: payload.accountType,
            image: payload.image,
            dob: payload.dob,
            country: payload.country,
            firebaseKey: payload.firebaseKey,
          });
        } else {
          // If customer does not exist, create a new record
          customer = await Customer.create({
            userId: userId,
            accountType: payload.accountType,
            image: payload.image,
            dob: payload.dob,
            country: payload.country,
            firebaseKey: payload.firebaseKey,
          });
        }

        // Optional: Add interests if provided
        const interestsToInsert = payload.interests ?? [];
        if (interestsToInsert.length > 0) {
          await CustomerInterest.destroy({
            where: {
              customerId: customer.customerId,
            },
          });

          const customerInterestsToInsert = interestsToInsert.map((serviceId) => ({
            customerId: customer.customerId,
            serviceId: serviceId,
          }));

          await CustomerInterest.bulkCreate(customerInterestsToInsert, {
            returning: true,
          });
        }

        const languagesToInsert = payload.languages ?? [];
        if (languagesToInsert.length > 0) {
          await UserLanguage.destroy({
            where: {
              userId: customer.userId,
            },
          });

          const customerLanguageToInsert = languagesToInsert.map((languageId) => ({
            userId: customer.userId, // Ensure customerId is correctly populated
            languageId: languageId, // This should be a valid user language ID
          }));

          // Bulk insert into UserLanguage table
          const insertedLanguages = await UserLanguage.bulkCreate(customerLanguageToInsert, {
            returning: true, // This allows us to get back the inserted records
          });
        }

        return h
          .response({
            isError: false,
            message: customer.isNewRecord ? 'Customer has been created successfully.' : 'Customer has been updated successfully.',
            data: customer.get({ plain: true }),
          })
          .code(customer.isNewRecord ? 201 : 200);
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
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Create or Update Customer',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        payload: customerPayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              customerId: Joi.number().required(),
              accountType: Joi.string().required(),
              userId: Joi.number().allow(null).optional(),
              image: Joi.string().allow(null).empty('').optional(),
              dob: Joi.date().iso().allow(null).optional(),
              countryCode: Joi.string()
                .pattern(/^\+[1-9]\d{0,3}$/)
                .required(),
              firebaseKey: Joi.string().allow(null).empty('').optional(),
              customerCount: Joi.number().optional(),
              customer_1Count: Joi.number().optional(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              customerId: Joi.number().required(),
              accountType: Joi.string().required(),
              userId: Joi.number().allow(null).optional(),
              image: Joi.string().allow(null).empty('').optional(),
              dob: Joi.date().iso().allow(null).optional(),
              countryCode: Joi.string().allow(null).empty('').optional(),
              firebaseKey: Joi.string().allow(null).empty('').optional(),
              customerCount: Joi.number().optional(),
              customer_1Count: Joi.number().optional(),
              updatedAt: Joi.date().iso(),
              createdAt: Joi.date().iso(),
            }).unknown(),
          }),
          400: Joi.object({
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
