import { Op, Sequelize, fn, BaseError } from 'sequelize';
import { ServerRoute, Request, ResponseToolkit } from '@hapi/hapi';
import { ICustomer, IQueryCustomer } from './../interface/customer';
import { customerQueryValidator, customerPayloadValidator, customerParamValidator } from './../validator/customer';
import { CustomerInterest } from './../../../models/customerInterest';
import { User } from '../../../models/user';
import { Customer } from '../../../models/customer';
import { UserLanguage } from '../../../models/userLanguage';
import { Language } from '../../../models/language';
import { Service } from '../../../models/service';

import sanitizeInput from './../../../util/sanitizeInput';
import { ContactMessage } from '../../../models/customerMessage';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
import { countryCodeJoiObject, phoneNumberJoiObject } from '../../../constants';
import { sendCustomerRegistrationEmail, sendCustomerRegistrationEmailAr } from '../../../service/mail';

const Joi = require('joi');
export const CustomerRoutes: ServerRoute[] = [
  {
    path: '',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const params = request.query as IQueryCustomer;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.customerId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        // AAA
        const countQuery = Customer.count({
          distinct: true,
          where: where,
          include: include,
        });

        const rowsQuery = Customer.findAll({
          attributes: [
            [Sequelize.col('Customer.customer_id'), 'customerId'],
            [Sequelize.col('Customer.account_type'), 'accountType'],
            [Sequelize.col('Customer.user_id'), 'userId'],
            [Sequelize.col('user.first_name'), 'firstName'],
            [Sequelize.col('user.last_name'), 'lastName'],
            [Sequelize.col('Customer.image'), 'image'],
            [Sequelize.col('Customer.dob'), 'dob'],
            [Sequelize.col('Customer.country'), 'country'],
            [Sequelize.col('Customer.firebase_key'), 'firebaseKey'],
            [Sequelize.literal('(SELECT COUNT(*) FROM bookings WHERE bookings.customer_id = "Customer".customer_id)'), 'customerCount'],
            [Sequelize.literal('(SELECT COUNT(*) FROM wallet_transactions WHERE wallet_transactions.customer_id = "Customer".customer_id)'), 'customer_1Count'],
            [Sequelize.literal('CAST("Customer".customer_id AS VARCHAR)'), 'customerLabel'],
          ],
          where: where,
          include: [
            {
              model: User,
              as: 'user', // Ensure this matches your association
              attributes: [], // Exclude unnecessary attributes if not needed
            },
          ],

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
      description: 'List of all Customer',
      auth: false,
      validate: {
        query: customerQueryValidator,
      },
      response: {
        status: {
          200: Joi.object({
            results: Joi.array().items(
              Joi.object({
                customerId: Joi.number().required(),
                accountType: Joi.string().required(),
                userId: Joi.number().allow(null).optional(),
                userLabel: Joi.string().allow(null).optional(),
                image: Joi.string().allow(null).empty('').optional(),
                dob: Joi.date().iso().allow(null).optional(),
                country: Joi.string().allow(null).empty('').optional(),
                firebaseKey: Joi.string().allow(null).empty('').optional(),
                customerCount: Joi.number(),
                customer_1Count: Joi.number(),
                customerLabel: Joi.string(),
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
        const params = request.query as IQueryCustomer;
        const pageSize = Math.min(params.pageSize || 20, 1000);
        const curPage = params.page || 0;

        const where: any = {};
        const include: any[] = [];
        const conditions: string[] = [];

        if (conditions.length > 0) {
          const intersectQuery = conditions.join(' INTERSECT ');
          where.customerId = {
            [Op.in]: Sequelize.literal(`(${intersectQuery})`),
          };
        }

        let results = await Customer.findAll({
          where: where,
          attributes: [
            [Sequelize.col('Customer.customer_id'), 'value'],
            [Sequelize.col('customer_id'), 'label'],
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
      description: 'List of all Customer for dropdown',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        query: customerQueryValidator,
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
        const {
          firstName,
          lastName,
          isNotification,
          accountType,
          image,
          dob,
          country,
          firebaseKey,
          interests = [],
          languages = [],
          phoneNumber,
          countryCode,
          email,
        } = request.payload as ICustomer;

        const { userId } = request.auth.credentials as { userId: number };

        const existingUser = await User.findOne({ where: { userId } });

        if (!existingUser) {
          return h.response({ message: 'User not found', isError: true }).code(400);
        }

        await existingUser.update({ firstName, lastName, isNotification, phoneNumber, countryCode, email });

        let customer = await Customer.findOne({ where: { userId } });

        if (customer) {
          await customer.update({ accountType, image, dob, country, firebaseKey });
        } else {
          customer = await Customer.create({ userId, accountType, image, dob, country, firebaseKey });
        }

        if (interests.length > 0) {
          await CustomerInterest.destroy({ where: { customerId: customer.customerId } });
          const customerInterestsToInsert = interests.map((serviceId) => ({ customerId: customer.customerId, serviceId }));
          await CustomerInterest.bulkCreate(customerInterestsToInsert);
        }

        if (languages.length > 0) {
          await UserLanguage.destroy({ where: { userId } });
          const customerLanguageToInsert = languages.map((languageId) => ({ userId, languageId }));
          await UserLanguage.bulkCreate(customerLanguageToInsert);
        }

        if (existingUser.email && customer.isNewRecord) {
          if (request.headers?.locale === 'ar') {
            sendCustomerRegistrationEmailAr(existingUser.email, `${existingUser.firstName} ${existingUser.lastName}`);
          } else {
            sendCustomerRegistrationEmail(existingUser.email, `${existingUser.firstName} ${existingUser.lastName}`);
          }
        }
        return h
          .response({
            isError: false,
            message: 'Congratulations! You account has been registered successfully.',
            data: customer.get({ plain: true }),
          })
          .code(201);
      } catch (err: any) {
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
              countryCode: Joi.string().allow(null).empty('').optional(),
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
          400: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },
  {
    path: '/me',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userId } = request.auth.credentials as { userId: number };

        const customer = await Customer.findOne({
          where: {
            userId: userId,
          },
          include: [
            {
              model: User,
              as: 'user',
              attributes: { exclude: ['password'] },
              include: [
                {
                  model: UserLanguage,
                  as: 'userLanguages',
                  attributes: ['userLanguageId'],
                  include: [
                    {
                      model: Language,
                      as: 'language',
                      attributes: ['title', 'languageId'],
                    },
                  ],
                },
              ],
            },
            {
              model: CustomerInterest,
              as: 'customerInterests',
              attributes: ['customerInterestId'],
              include: [
                {
                  model: Service,
                  as: 'service',
                  attributes: ['serviceId', 'name', 'level'],
                },
              ],
            },
          ],
        });

        if (!customer) {
          return h.response({ isError: true, message: 'Looks invalid customer ID' }).code(404);
        }

        return h.response(customer.get({ plain: true }));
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
      description: 'Get customer By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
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
  {
    path: '',
    method: 'PATCH',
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

        if (payload.firstName && payload.firstName !== existingUser.firstName) {
          await existingUser.update({
            firstName: payload.firstName,
          });
        }
        if (payload.lastName && payload.lastName !== existingUser.lastName) {
          await existingUser.update({
            lastName: payload.lastName,
          });
        }
        if (payload.phoneNumber !== undefined && payload.phoneNumber !== existingUser.phoneNumber) {
          await existingUser.update({
            phoneNumber: payload.phoneNumber,
          });
        }
        if (payload.email && payload.email !== existingUser.email) {
          await existingUser.update({
            email: payload.email,
          });
        }
        if (payload.isNotification !== undefined && payload.isNotification !== existingUser.isNotification) {
          await existingUser.update({
            isNotification: payload.isNotification,
          });
        }
        if (payload.currentLanguage && payload.currentLanguage !== existingUser.currentLanguage) {
          await existingUser.update({
            currentLanguage: payload.currentLanguage,
          });
        }
        let customer = await Customer.findOne({
          where: {
            userId: userId,
          },
        });

        if (!customer) {
          return h.response({ isError: true, message: 'Looks invalid customer ID' }).code(404);
        }

        //        if (payload.interests) {
        //          await CustomerInterest.destroy({
        //            where: {
        //              customerId: customer.customerId,
        //            },
        //          });
        //          const interestsToInsert = payload.interests ?? [];
        //
        //          const customerInterestsToInsert = interestsToInsert.map((serviceId) => ({
        //            customerId: customer.customerId,
        //            serviceId: serviceId,
        //          }));
        //
        //          await CustomerInterest.bulkCreate(customerInterestsToInsert, {
        //            returning: true,
        //          });
        //        }

        if (payload.languages) {
          await UserLanguage.destroy({
            where: {
              userId: customer.userId,
            },
          });

          const languagesToInsert = payload.languages ?? [];

          const customerLanguageToInsert = languagesToInsert.map((languageId) => ({
            userId: customer.userId, // Ensure customerId is correctly populated
            languageId: languageId, // This should be a valid user language ID
          }));

          // Bulk insert into UserLanguage table
          const insertedLanguages = await UserLanguage.bulkCreate(customerLanguageToInsert, {
            returning: true, // This allows us to get back the inserted records
          });
        }

        if (payload.accountType !== undefined && payload.accountType !== customer.accountType) {
          await customer.update({
            accountType: payload.accountType,
          });
        }

        if (payload.image !== undefined && payload.image !== customer.image) {
          await customer.update({
            image: payload.image,
          });
        }

        if (payload.dob !== undefined && payload.dob !== customer.dob) {
          await customer.update({
            dob: payload.dob,
          });
        }

        if (payload.country !== undefined && payload.country !== customer.country) {
          await customer.update({
            country: payload.country,
          });
        }

        if (payload.firebaseKey !== undefined && payload.firebaseKey !== customer.firebaseKey) {
          await customer.update({
            firebaseKey: payload.firebaseKey,
          });
        }

        return h.response({ isError: false, message: 'Customer updated successfully', data: customer.get({ plain: true }) });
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
      description: 'Update Customer By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        payload: customerPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              customerId: Joi.number().required(),
              accountType: Joi.string().optional(),
              userId: Joi.number().allow(null).optional(),
              image: Joi.string().allow(null).empty('').optional(),
              dob: Joi.date().iso().allow(null).optional(),
              countryCode: Joi.string().allow(null).empty('').optional(),
              firebaseKey: Joi.string().allow(null).empty('').optional(),
              customerCount: Joi.number(),
              customer_1Count: Joi.number(),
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
    path: '/detail/{customerId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};
        const include: any[] = [];

        const customer = await Customer.findOne({
          attributes: [
            [Sequelize.col('Customer.customer_id'), 'customerId'],
            [Sequelize.col('Customer.account_type'), 'accountType'],
            [Sequelize.col('Customer.user_id'), 'userId'],
            [Sequelize.col('Customer.image'), 'image'],
            [Sequelize.col('Customer.dob'), 'dob'],
            [Sequelize.col('Customer.country_code'), 'countryCode'],
            [Sequelize.col('Customer.firebase_key'), 'firebaseKey'],
            [Sequelize.literal('(SELECT "user".user_id FROM users as "user" WHERE "user".user_id = "Customer".user_id)'), 'UserLabel'],
          ],
          where: {
            customerId: request.params.customerId,
            ...where,
          },
          include: [...include],
        });

        if (!customer) {
          return h.response({ isError: true, message: 'Invalid customer ID' }).code(404);
        }

        return h.response(customer.get({ plain: true }));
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
      description: 'Get customer By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant', 'admin'] }],
      },
      validate: {
        params: customerParamValidator,
      },
      response: {
        status: {
          200: Joi.object({
            customerId: Joi.number().required(),
            accountType: Joi.string().required(),
            userId: Joi.number().allow(null).optional(),
            userLabel: Joi.string().allow(null).optional(),
            image: Joi.string().allow(null).empty('').optional(),
            dob: Joi.date().iso().allow(null).optional(),
            countryCode: Joi.string().allow(null).empty('').optional(),
            firebaseKey: Joi.string().allow(null).empty('').optional(),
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
    path: '/{customerId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const customer = await Customer.findOne({
          where: {
            customerId: request.params.customerId,
            ...where,
          },
        });

        if (!customer) {
          return h.response({ isError: true, message: 'Invalid customer ID' }).code(404);
        }

        await customer.destroy();

        return h.response({ isError: false, message: 'customer Deleted Successfully' }).code(202);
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
      description: 'Delete customer By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: customerParamValidator,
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
    path: '/contactMessages',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { subject, description } = request.payload as { subject: string; description: string };
        const { userId } = request.auth.credentials as { userId: number };

        // Find the customer based on userId
        const customer = await Customer.findOne({ where: { userId } });
        if (!customer) {
          return h.response({ message: request.i18n.customer_not_found, isError: true }).code(404);
        }

        // Create a new ContactMessage
        const contactMessage = await ContactMessage.create({
          subject,
          description,
          customerId: customer.customerId,
        });

        return h
          .response({
            message: 'Contact message created successfully',
            data: contactMessage,
            isError: false,
          })
          .code(201);
      } catch (err: any) {
        console.error('Error creating contact message:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
    options: {
      description: 'Create a new contact message',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer'] }],
      },
      validate: {
        payload: Joi.object({
          subject: Joi.string().max(255).required(),
          description: Joi.string().max(1000).required(),
        }),
      },
      response: {
        status: {
          201: Joi.object().unknown(),
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },

  // GET /contactMessages - Retrieve paginated list of contact messages
  {
    path: '/contactMessages',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { page = 1, pageSize = 10 } = request.query as { page: number; pageSize: number };
        const offset = (page - 1) * pageSize;

        // Find contact messages with pagination
        const { count, rows } = await ContactMessage.findAndCountAll({
          limit: pageSize,
          offset,
          include: [{ model: Customer, as: 'customer', attributes: ['customerId', 'accountType'] }],
        });

        return h.response({
          total: count,
          page,
          pageSize,
          data: rows,
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching contact messages:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
    options: {
      description: 'Get paginated list of contact messages',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(10),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },

  // GET /contactMessages/{messageId} - Retrieve a specific contact message by ID
  {
    path: '/contactMessages/{messageId}',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { messageId } = request.params;

        // Find the contact message by ID
        const contactMessage = await ContactMessage.findByPk(messageId, {
          include: [{ model: Customer, as: 'customer', attributes: ['customerId', 'accountType'] }],
        });

        if (!contactMessage) {
          return h.response({ message: 'Contact message not found', isError: true }).code(404);
        }

        return h.response(contactMessage);
      } catch (err: any) {
        console.error('Error fetching contact message:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
    options: {
      description: 'Get a specific contact message by ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'admin'] }],
      },
      validate: {
        params: Joi.object({
          messageId: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          404: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },

  // DELETE /contactMessages/{messageId} - Delete a specific contact message by ID
  {
    path: '/contactMessages/{messageId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { messageId } = request.params;

        // Find the contact message by ID
        const contactMessage = await ContactMessage.findByPk(messageId);

        if (!contactMessage) {
          return h.response({ message: 'Contact message not found', isError: true }).code(404);
        }

        // Delete the contact message
        await contactMessage.destroy();

        return h.response({ message: 'Contact message deleted successfully', isError: false }).code(200);
      } catch (err: any) {
        console.error('Error deleting contact message:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
    options: {
      description: 'Delete a specific contact message by ID',
      auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
      validate: {
        params: Joi.object({
          messageId: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
          }),
          404: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
          }),
          500: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
          }),
        },
      },
    },
  },
];
