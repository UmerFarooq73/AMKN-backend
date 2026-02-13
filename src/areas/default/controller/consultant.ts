import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { BaseError, IncludeOptions, Op, Order, Sequelize, where } from 'sequelize';
import { IQueryConsultant } from './../interface/consultant';
import { consultantParamValidator, consultantQueryValidator, topConsultantQueryValidator } from './../validator/consultant';

import { sequelize } from '../../../config/db';
import { countryCodeJoiObject, phoneNumberJoiObject } from '../../../constants';
import { ConsultantEducation } from '../../../models/consultantEducation';
import { ConsultantExperience } from '../../../models/consultantExperience';
import { ConsultantService } from '../../../models/consultantService';
import { Customer } from '../../../models/customer';
import { CustomerInterest } from '../../../models/customerInterest';
import { LicensesCertificates } from '../../../models/licensesCertificates';
import { Rating } from '../../../models/rating';
import { User } from '../../../models/user';
import { UserLanguage } from '../../../models/userLanguage';
import { WithdrawRequest } from '../../../models/withDrawRequest';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
import { Consultant, ConsultantWorkingHours } from './../../../models/consultant';
import { stat } from 'fs';
import { Service } from '../../../models/service';
import { Language } from '../../../models/language';
import { platform } from 'process';
import { sendConsultantRegistrationEmail, sendConsultantRegistrationEmailAr, sendConsultantWalletWitdrawEmail, sendConsultantWalletWitdrawEmailAr } from '../../../service/mail';
import { now } from 'moment';
import { ContactMessage } from '../../../models/customerMessage';
import { convertToSaudiTime } from '../../../util/helper';

const Joi = require('joi');

export const ConsultantRoutes: ServerRoute[] = [
  /* TOp Consultants API - Removed as per new requirements*/
  /*
  {
    path: '/topConsultants',
    method: 'GET',
    options: {
      description: 'Fetch top consultants with related data.',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['customer'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(10),
          sortBy: Joi.string().valid('consultant_id', 'firstName').default('consultant_id'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown().label('SuccessResponse'),
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        // Step 1: Get the customer ID and interests
        const userId = request.auth.credentials.userId as number;
        const customer = await Customer.findOne({ where: { userId } });
        if (!customer) {
          return h.response({ isError: true, message: request.i18n.customer_not_found }).code(404);
        }

        const customerId = customer.customerId;
        const customerInterests = await CustomerInterest.findAll({
          where: { customerId },
          attributes: ['serviceId'],
        });
        const serviceIds = customerInterests.map((interest) => interest.serviceId);

        const {
          page = 1,
          pageSize = 10,
          sortBy = 'consultant_id',
          sortOrder = 'DESC',
        } = request.query as {
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        let whereClause: any = { status: true };

        // Step 2: Define the query conditions (serviceId filter if customer has interests)
        if (serviceIds.length) {
          whereClause = {
            ...whereClause,
            '$consultantServices.service_id$': { [Op.in]: serviceIds },
          };
        }

        let consultants;

        // Average rating literal as per new requirement
        const averageRatingLiteral = Sequelize.literal(`
        ROUND(
          COALESCE(
            AVG(
              CASE 
                WHEN "ratings"."rating" > 0 
                THEN "ratings"."rating"::NUMERIC 
                ELSE NULL 
              END
            ),
            0
          ),
          2
        )
      `);

        // Step 3: Try fetching consultants based on customer interests
        if (serviceIds.length) {
          consultants = await Consultant.findAll({
            subQuery: false,
            where: whereClause,
            include: [
              {
                model: User,
                as: 'user',
                attributes: [
                  ['first_name', 'firstName'],
                  ['last_name', 'lastName'],
                  ['user_name', 'userName'],
                ],
                required: true,
              },
              {
                model: ConsultantService,
                as: 'consultantServices',
                required: true,
                where: { service_id: { [Op.in]: serviceIds } },
              },
              {
                model: Rating,
                as: 'ratings',
                attributes: [],
                required: false,
              },
              {
                model: ConsultantExperience,
                as: 'experiences',
                attributes: [['experience_id', 'experienceId'], 'role', 'company', ['years_of_experience', 'yearsOfExperience'], 'description', 'file_path'],
              },
            ],
            attributes: [
              [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
              [Sequelize.col('Consultant.gender'), 'gender'],
              [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
              [Sequelize.col('Consultant.industry_name'), 'industryName'],
              [Sequelize.col('Consultant.country'), 'country'],
              [Sequelize.col('Consultant.image'), 'image'],
              [Sequelize.col('Consultant.profession'), 'profession'],
              [Sequelize.col('Consultant.description'), 'description'],
              [Sequelize.col('Consultant.education'), 'education'],
              [Sequelize.col('Consultant.user_id'), 'userId'],
              [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
              [Sequelize.col('Consultant.firebase_key'), 'firebaseKey'],
              [Sequelize.col('Consultant.start_time'), 'startTime'],
              [Sequelize.col('Consultant.end_time'), 'endTime'],
              [Sequelize.col('Consultant.break_start_time'), 'breakStartTime'],
              [Sequelize.col('Consultant.break_end_time'), 'breakEndTime'],
              [Sequelize.col('Consultant.working_days'), 'workingDays'],
              [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
              [Sequelize.col('Consultant.account_title'), 'accountTitle'],
              [Sequelize.col('Consultant.account_number'), 'accountNumber'],
              [Sequelize.col('Consultant.head_line'), 'headLine'],
              [
                Sequelize.literal(`
                CAST(
                  ROUND(
                    COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) +
                    (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                    2
                  ) AS NUMERIC
                )
              `),
                'consultationFee',
              ],
              [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
              // Use the new averageRating calculation
              [averageRatingLiteral, 'averageRating'],
              [Sequelize.literal('(SELECT COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
            ],
            offset,
            limit,
            // Order first by average rating (DESC) then by the provided sortBy field
            order: [
              [averageRatingLiteral, 'DESC'],
              [Sequelize.col(`Consultant.${sortBy}`), sortOrder],
            ],
            group: ['Consultant.consultant_id', 'user.user_id', 'consultantServices.consultant_service_id', 'experiences.experience_id'],
          });
        }

        // Step 4: If no consultants found based on customer interests, fetch top-rated consultants
        if (!consultants || consultants.length === 0) {
          consultants = await Consultant.findAll({
            subQuery: false,
            where: { status: true },
            include: [
              {
                model: User,
                as: 'user',
                attributes: [
                  ['first_name', 'firstName'],
                  ['last_name', 'lastName'],
                  ['user_name', 'userName'],
                ],
                required: true,
              },
              {
                model: Rating,
                as: 'ratings',
                attributes: [],
                required: false,
              },
              {
                model: ConsultantExperience,
                as: 'experiences',
                attributes: [['experience_id', 'experienceId'], 'role', 'company', ['years_of_experience', 'yearsOfExperience'], 'description', 'file_path'],
              },
            ],
            attributes: [
              [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
              [Sequelize.col('Consultant.gender'), 'gender'],
              [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
              [Sequelize.col('Consultant.industry_name'), 'industryName'],
              [Sequelize.col('Consultant.country'), 'country'],
              [Sequelize.col('Consultant.image'), 'image'],
              [Sequelize.col('Consultant.profession'), 'profession'],
              [Sequelize.col('Consultant.description'), 'description'],
              [Sequelize.col('Consultant.education'), 'education'],
              [Sequelize.col('Consultant.user_id'), 'userId'],
              [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
              [Sequelize.col('Consultant.firebase_key'), 'firebaseKey'],
              [Sequelize.col('Consultant.start_time'), 'startTime'],
              [Sequelize.col('Consultant.end_time'), 'endTime'],
              [Sequelize.col('Consultant.break_start_time'), 'breakStartTime'],
              [Sequelize.col('Consultant.break_end_time'), 'breakEndTime'],
              [Sequelize.col('Consultant.working_days'), 'workingDays'],
              [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
              [Sequelize.col('Consultant.account_title'), 'accountTitle'],
              [Sequelize.col('Consultant.account_number'), 'accountNumber'],
              [Sequelize.col('Consultant.head_line'), 'headLine'],
              [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
              // Use the new averageRating calculation
              [averageRatingLiteral, 'averageRating'],
              [Sequelize.literal('(SELECT COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
              [
                Sequelize.literal(`
                CAST(
                  ROUND(
                    COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) +
                    (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                    2
                  ) AS NUMERIC
                )
              `),
                'consultationFee',
              ],
            ],
            offset,
            limit,
            // Order by average rating descending
            order: [[averageRatingLiteral, 'DESC']],
            group: [
              'Consultant.consultant_id',
              'Consultant.gender',
              'Consultant.date_of_birth',
              'Consultant.industry_name',
              'Consultant.country',
              'Consultant.image',
              'Consultant.profession',
              'Consultant.description',
              'Consultant.education',
              'Consultant.user_id',
              'Consultant.slot_duration',
              'Consultant.firebase_key',
              'Consultant.start_time',
              'Consultant.end_time',
              'Consultant.break_start_time',
              'Consultant.break_end_time',
              'Consultant.working_days',
              'Consultant.bank_account_name',
              'Consultant.account_title',
              'Consultant.account_number',
              'Consultant.head_line',
              'Consultant.consultation_fee',
              'user.user_id',
              'user.first_name',
              'user.last_name',
              'user.user_name',
              'experiences.experience_id',
              'experiences.role',
              'experiences.company',
              'experiences.years_of_experience',
              'experiences.description',
              'experiences.file_path',
            ],
          });
        }

        // Step 5: If still no consultants found, return a random 10 consultants (now ordered by average rating)
        if (!consultants || consultants.length === 0) {
          consultants = await Consultant.findAll({
            subQuery: false,
            where: { status: true },
            include: [
              {
                model: User,
                as: 'user',
                attributes: [
                  ['first_name', 'firstName'],
                  ['last_name', 'lastName'],
                  ['user_name', 'userName'],
                ],
                required: true,
              },
              {
                model: ConsultantExperience,
                as: 'experiences',
                attributes: [['experience_id', 'experienceId'], 'role', 'company', ['years_of_experience', 'yearsOfExperience'], 'description', 'file_path'],
              },
            ],
            attributes: [
              [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
              [Sequelize.col('Consultant.gender'), 'gender'],
              [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
              [Sequelize.col('Consultant.industry_name'), 'industryName'],
              [Sequelize.col('Consultant.country'), 'country'],
              [Sequelize.col('Consultant.image'), 'image'],
              [Sequelize.col('Consultant.profession'), 'profession'],
              [Sequelize.col('Consultant.description'), 'description'],
              [Sequelize.col('Consultant.education'), 'education'],
              [Sequelize.col('Consultant.user_id'), 'userId'],
              [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
              [Sequelize.col('Consultant.firebase_key'), 'firebaseKey'],
              [Sequelize.col('Consultant.start_time'), 'startTime'],
              [Sequelize.col('Consultant.end_time'), 'endTime'],
              [Sequelize.col('Consultant.break_start_time'), 'breakStartTime'],
              [Sequelize.col('Consultant.break_end_time'), 'breakEndTime'],
              [Sequelize.col('Consultant.working_days'), 'workingDays'],
              [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
              [Sequelize.col('Consultant.account_title'), 'accountTitle'],
              [Sequelize.col('Consultant.account_number'), 'accountNumber'],
              [Sequelize.col('Consultant.head_line'), 'headLine'],
              [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
              // Use the new averageRating calculation
              [averageRatingLiteral, 'averageRating'],
              [Sequelize.literal('(SELECT COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
              [
                Sequelize.literal(`
                CAST(
                  ROUND(
                    COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) +
                    (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                    2
                  ) AS NUMERIC
                )
              `),
                'consultationFee',
              ],
            ],
            // Order by average rating descending
            order: [[averageRatingLiteral, 'DESC']],
            limit: 10,
          });
        }

        return h.response({
          results: consultants,
          total: consultants.length,
          page: page,
          pageSize: pageSize,
          isError: false,
        });
      } catch (error) {
        console.error('Error in topConsultants API:', error);
        return h.response({ isError: true, message: 'An error occurred.' }).code(500);
      }
    },
  },
*/

{
  path: '/topConsultants',
  method: 'GET',
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const params = request.query as IQueryConsultant;
      const pageSize = Math.min(Number(params.pageSize) || 20, 1000);
      const curPage = Number(params.page) || 0;

      // Include config for count query
      const includeConfig = [
        {
          model: User,
          where: { status: true, is_deleted: false },
          as: 'user',
          attributes: [],
          required: true,
        },
      ];

      let count: number;
      try {
        count = await Consultant.count({
          include: includeConfig,
          where: { approvalStatus: 'approved' },
        });
      } catch (countErr) {
        console.error('Error counting consultants:', countErr);
        throw new Error(`Count query failed: ${countErr}`);
      }

      let rows;
      try {
        rows = await Consultant.findAll({
          where: { approvalStatus: 'approved' },
          include: [
            {
              model: User,
              where: { status: true, is_deleted: false },
              as: 'user',
              attributes: ['userName', 'firstName', 'lastName', 'status'],
              required: true,
            },
            {
              model: ConsultantWorkingHours,
              as: 'workingHours',
              attributes: ['day', 'startTime', 'endTime', 'breakStartTime', 'breakEndTime'],
            },
          ],
          attributes: [
            [Sequelize.col('Consultant.consultant_id'), 'consultant_id'],
            [Sequelize.col('Consultant.user_id'), 'userId'],
            [Sequelize.col('Consultant.industry_name'), 'industryName'],
            [Sequelize.col('Consultant.working_days'), 'workingDays'],
            [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
            [Sequelize.col('Consultant.head_line'), 'headLine'],
            [Sequelize.col('Consultant.image'), 'image'],
            [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
            [Sequelize.col('Consultant.approval_status'), 'approvalStatus'],
            [Sequelize.col('Consultant.account_number'), 'accountNumber'],
            [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
            [Sequelize.col('Consultant.account_title'), 'accountTitle'],
            [Sequelize.col('Consultant.profession'), 'profession'],
            [Sequelize.col('Consultant.description'), 'description'],
            [Sequelize.col('Consultant.education'), 'education'],
            [Sequelize.col('Consultant.country'), 'country'],
            [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
            [Sequelize.col('Consultant.gender'), 'gender'],
            [
              Sequelize.literal(`
                CAST(
                  ROUND(
                    COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) +
                    (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                    2
                  ) AS NUMERIC
                )
              `),
              'consultationFee',
            ],
            [
              Sequelize.literal(`
                (SELECT COALESCE(AVG(r.rating), 0) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)::DECIMAL(10,2)
              `),
              'averageRating',
            ],
            [
              Sequelize.literal(`
                (SELECT COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)
              `),
              'ratingCount',
            ],
          ],
          order: [
            [
              Sequelize.literal(`
                (SELECT COALESCE(AVG(r.rating), 0) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)::DECIMAL(10,2)
              `),
              'DESC',
            ],
          ],
          offset: curPage * pageSize,
          limit: pageSize,
        });
      } catch (rowsErr) {
        console.error('Error fetching consultant rows:', rowsErr);
        throw new Error(`Rows query failed: ${rowsErr}`);
      }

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
        err.message = `Type: ${err?.name}, ${errors.map((x) => x.message).join(', ')}`;
      }

      console.error('Top consultants handler error:', err);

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
    description: 'List of all approved consultants sorted by average rating in descending order',
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['consultant', 'customer', 'admin'] }],
    },
    validate: {
      query: topConsultantQueryValidator,
    },
    response: {
      status: {
        200: Joi.object({
          results: Joi.array().items(Joi.object({}).unknown()),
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
    path: '/getAllBy',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const {
          serviceId,
          page = 1,
          pageSize = 20,
          sortBy = 'consultantId',
          sortOrder = 'ASC',
          search,
          getAll,
        } = request.query as {
          serviceId?: string;
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
          search?: string;
          getAll?: boolean;
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;
        const where: any = {};

        if (!getAll) {
          where.status = true;
        }

        const include: IncludeOptions[] = [
          {
            model: User,
            as: 'user',
            attributes: ['first_name', 'last_name', 'user_name', 'email', 'phone_number'],
            required: true,
          },
          {
            model: ConsultantService,
            as: 'consultantServices',
            required: serviceId ? true : false,
            where: serviceId
              ? {
                  serviceId: {
                    [Op.in]: serviceId.split(',').map((id) => parseInt(id, 10)),
                  },
                }
              : undefined,
          },
          {
            model: Rating,
            as: 'ratings',
            required: false,
            attributes: [],
          },
        ];

        // Modify search functionality to use industry-standard search techniques
        if (search) {
          const searchTerms = search.trim().split(/\s+/).filter(Boolean);

          const highPriorityConditions = searchTerms.map((term: string) => ({
            [Op.or]: [{ '$user.first_name$': { [Op.iLike]: `%${term}%` } }, { '$user.last_name$': { [Op.iLike]: `%${term}%` } }, { '$user.email$': { [Op.iLike]: `%${term}%` } }],
          }));

          const lowPriorityConditions = searchTerms.map((term: string) => ({
            headLine: { [Op.iLike]: `%${term}%` },
          }));

          where[Op.or] = [...highPriorityConditions, ...lowPriorityConditions];
        }

        // Modify order to prioritize firstName, lastName, and headLine matches for ranking
        const order: Order = [];

        if (search) {
          const searchEscaped = search.replace(/'/g, "''"); // Escape single quotes in search terms

          const firstNameMatch = `(CASE WHEN "user"."first_name" ILIKE '%${searchEscaped}%' THEN 1 ELSE 0 END)`;
          const lastNameMatch = `(CASE WHEN "user"."last_name" ILIKE '%${searchEscaped}%' THEN 1 ELSE 0 END)`;
          const headLineMatch = `(CASE WHEN "Consultant"."head_line" ILIKE '%${searchEscaped}%' THEN 1 ELSE 0 END)`;

          const rankingExpression = `${firstNameMatch} + ${lastNameMatch} + (${headLineMatch} * 0.5)`;

          order.push([Sequelize.literal(rankingExpression), 'DESC']);
        }

        // Add additional ordering based on sortBy and sortOrder
        if (sortBy === 'firstName') {
          order.push([{ model: User, as: 'user' }, 'first_name', sortOrder]);
        } else if (sortBy === 'consultantId') {
          order.push(['consultantId', sortOrder]);
        } else {
          order.push([sortBy, sortOrder]);
        }

        let { rows: consultants, count }: any = await Consultant.findAndCountAll({
          subQuery: false,
          where,
          include,
          attributes: [
            [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
            [Sequelize.col('Consultant.gender'), 'gender'],
            [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
            [Sequelize.col('Consultant.country'), 'country'],
            [Sequelize.col('Consultant.image'), 'image'],
            [Sequelize.col('Consultant.profession'), 'profession'],
            [Sequelize.col('Consultant.description'), 'description'],
            [Sequelize.col('Consultant.education'), 'education'],
            [Sequelize.col('Consultant.user_id'), 'userId'],
            [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
            [Sequelize.col('Consultant.firebase_key'), 'firebaseKey'],
            [Sequelize.col('Consultant.start_time'), 'startTime'],
            [Sequelize.col('Consultant.end_time'), 'endTime'],
            [Sequelize.col('Consultant.break_start_time'), 'breakStartTime'],
            [Sequelize.col('Consultant.break_end_time'), 'breakEndTime'],
            [Sequelize.col('Consultant.working_days'), 'workingDays'],
            [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
            [Sequelize.col('Consultant.account_title'), 'accountTitle'],
            [Sequelize.col('Consultant.account_number'), 'accountNumber'],
            [Sequelize.col('Consultant.head_line'), 'headLine'],
            [Sequelize.col('Consultant.platform_fee'), 'platformFee'],
            [Sequelize.col('Consultant.status'), 'status'],
            [
              Sequelize.literal(`
              CAST(
                ROUND(
                  COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) + 
                  (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                  2
                ) AS NUMERIC
              )
            `),
              'consultationFee',
            ],
            [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
            [Sequelize.col('user.user_id'), 'user.userId'],
            [Sequelize.col('user.first_name'), 'user.first_name'],
            [Sequelize.col('user.last_name'), 'user.last_name'],
            [Sequelize.col('user.email'), 'user.email'],
            [Sequelize.col('user.phone_number'), 'user.phone_number'],
            [Sequelize.col('user.user_name'), 'user.user_name'],
            [Sequelize.col('consultantServices.consultant_service_id'), 'consultantServices.consultantServiceId'],
            [
              Sequelize.literal(`
                (SELECT 
                  COALESCE(AVG(r.rating), 0) 
                 FROM ratings r 
                 WHERE r.consultant_id = "Consultant".consultant_id
                )::DECIMAL(10,2)
              `),
              'averageRating',
            ],
            [Sequelize.literal('(SELECT  COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
          ],
          offset,
          limit,
          order,
          distinct: true,
          group: [
            'Consultant.consultant_id',
            'Consultant.gender',
            'Consultant.date_of_birth',
            'Consultant.country',
            'Consultant.image',
            'Consultant.profession',
            'Consultant.description',
            'Consultant.education',
            'Consultant.user_id',
            'Consultant.consultation_fee',
            'Consultant.slot_duration',
            'Consultant.firebase_key',
            'Consultant.start_time',
            'Consultant.end_time',
            'Consultant.break_start_time',
            'Consultant.break_end_time',
            'Consultant.working_days',
            'Consultant.bank_account_name',
            'Consultant.account_title',
            'Consultant.account_number',
            'Consultant.head_line',
            'Consultant.platform_fee',
            'Consultant.status',
            'user.user_id',
            'user.first_name',
            'user.last_name',
            'consultantServices.consultant_service_id',
          ],
        });

        const total = Array.isArray(count) ? count.length : count;
        if (consultants && consultants.length > 0) {
          consultants = consultants.map((consultant: any) => {
            const consultantObj = typeof consultant.toJSON === 'function' ? consultant.toJSON() : { ...consultant };

            if (consultantObj.user && typeof consultantObj.user === 'object') {
              const user = consultantObj.user;

              user.firstName = user.first_name != null ? user.first_name : null;
              user.lastName = user.last_name != null ? user.last_name : null;
              user.phoneNumber = user.phone_number != null ? user.phone_number : null;
              user.userName = user.user_name != null ? user.user_name : null;

              if ('first_name' in user) delete user.first_name;
              if ('last_name' in user) delete user.last_name;
              if ('phone_number' in user) delete user.phone_number;
              if ('user_name' in user) delete user.user_name;
            }

            return consultantObj;
          });
        }

        return h.response({
          results: consultants,
          total: total,
          page: page,
          pageSize: pageSize,
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching consultants:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching consultants.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : undefined,
          })
          .code(500);
      }
    },

    options: {
      description: 'Get list of consultants, optionally filtered by service ID, with pagination, sorting, and search',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['customer', 'admin'] },
      },
      validate: {
        query: Joi.object({
          serviceId: Joi.string().optional().description('Comma-separated list of service IDs'),
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('consultantId', 'firstName').default('consultantId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
          search: Joi.string().optional().description('Search term for firstName, lastName, or headLine').allow(null).empty(''),
          getAll: Joi.boolean().default(false).allow(null).empty(''),
        }),
        failAction: async (request, h, err: any) => {
          // Log the validation error
          console.error('Validation error:', err);

          // Return a standardized error response
          return h
            .response({
              message: 'Invalid request parameters.',
              isError: true,
              statusCode: 400,
              validation: err.details,
            })
            .code(400)
            .takeover();
        },
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          400: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
  },

  {
    path: '/onboardingConsultant',
    method: 'POST',
    options: {
      description: 'Complete User Onboarding for Consultant',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant', 'admin'] }],
      },
      validate: {
        payload: Joi.object({
          personalInformation: Joi.object({
            image: Joi.string().allow(null).empty(''),
            firstName: Joi.string().required(),
            lastName: Joi.string().required(),
            phoneNumber: phoneNumberJoiObject.required(),
            gender: Joi.string().valid('Male', 'Female', 'Other').allow(null).empty('').optional(),
            dateOfBirth: Joi.date().iso().allow(null).empty('').optional(),
            country: Joi.string().required(),
            headLine: Joi.string().max(255).allow(null).empty('').optional(),
            countryCode: countryCodeJoiObject.required().allow(null).empty('').optional(),
            about: Joi.string().max(1000).allow(null).empty('').optional(),
            email: Joi.string().email().allow(null).empty('').optional(),
            industryName: Joi.string().allow(null).empty('').optional(),
            firebaseKey: Joi.string().allow(null).empty('').optional(),
             resume: Joi.string().uri().allow(null).empty('').optional(), 
          }).required(),
          services: Joi.array().items(Joi.any()).allow(null).empty('').optional(),
          languages: Joi.array()
            .items(
              Joi.object({
                languageId: Joi.number().integer().positive().required(),
                level: Joi.string().valid('Beginner', 'Intermediate', 'Advanced', 'Native').allow(null).empty('').optional(),
              })
                .allow(null)
                .empty('')
                .optional(),
            )
            .allow(null)
            .empty('')
            .optional(),
          preferences: Joi.object({
            consultationFee: Joi.number().min(0).allow(null).empty('').optional(),
            slotDuration: Joi.number().min(15).max(120).allow(null).empty('').optional(),
            workingHours: Joi.object({
              startTime: Joi.string()
                .pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)
                .allow(null)
                .empty('')
                .optional(),
              endTime: Joi.string()
                .pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)
                .allow(null)
                .empty('')
                .optional(),
            })
              .custom((value: any, helpers: any) => {
                if (!value || !value.startTime || !value.endTime) return value; // Allow null or empty
                const [startHour, startMinute] = value.startTime.split(':').map(Number);
                const [endHour, endMinute] = value.endTime.split(':').map(Number);
                if (startHour > endHour || (startHour === endHour && startMinute >= endMinute)) {
                  return helpers.error('any.invalid', 'startTime must be less than endTime');
                }
                return value;
              }, 'Working Hours Time Validation')
              .allow(null)
              .empty('')
              .optional(),
            breakTime: Joi.object({
              startTime: Joi.string()
                .pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)
                .allow(null)
                .empty('')
                .optional(),
              endTime: Joi.string()
                .pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)
                .allow(null)
                .empty('')
                .optional(),
            })
              .custom((value: any, helpers: any) => {
                if (!value || !value.startTime || !value.endTime) return value;
                const [breakStartHour, breakStartMinute] = value.startTime.split(':').map(Number);
                const [breakEndHour, breakEndMinute] = value.endTime.split(':').map(Number);
                const [workStartHour, workStartMinute] = helpers.state.ancestors[0].workingHours.startTime.split(':').map(Number);
                const [workEndHour, workEndMinute] = helpers.state.ancestors[0].workingHours.endTime.split(':').map(Number);

                if (
                  breakStartHour < workStartHour ||
                  (breakStartHour === workStartHour && breakStartMinute < workStartMinute) ||
                  breakEndHour > workEndHour ||
                  (breakEndHour === workEndHour && breakEndMinute > workEndMinute)
                ) {
                  return helpers.message('Break time must be within working hours');
                }

                if (breakStartHour > breakEndHour || (breakStartHour === breakEndHour && breakStartMinute >= breakEndMinute)) {
                  return helpers.message('breakStartTime must be less than breakEndTime');
                }

                return value;
              }, 'Break Time Validation')
              .allow(null)
              .empty('')
              .optional(),
            workingDays: Joi.array()
              .items(Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'))
              .allow(null)
              .empty('')
              .optional(),
          })
            .allow(null)
            .empty('')
            .optional(),
          bankInformation: Joi.object({
            bankAccountName: Joi.string().max(255).allow(null).empty('').optional(),
            accountTitle: Joi.string().max(255).allow(null).empty('').optional(),
            accountNumber: Joi.string().allow(null).empty('').optional(),
          })
            .allow(null)
            .empty('')
            .optional(),
          education: Joi.array()
            .items(
              Joi.object({
                degree: Joi.string().allow(null).empty('').optional(),
                institution: Joi.string().allow(null).empty('').optional(),
                file_path: Joi.string().max(555).allow(null).empty('').optional(),
              })
                .allow(null)
                .empty('')
                .optional(),
            )
            .allow(null)
            .empty('')
            .optional(),
          experience: Joi.array()
            .items(
              Joi.object({
                role: Joi.string().allow(null).empty('').optional(),
                company: Joi.string().allow(null).empty('').optional(),
                yearsOfExperience: Joi.number().positive().allow(null).empty('').optional(),
                description: Joi.string().allow(null).empty('').optional(),
                file_path: Joi.string().max(555).allow(null).empty('').optional(),
              })
                .allow(null)
                .empty('')
                .optional(),
            )
            .allow(null)
            .empty('')
            .optional(),
          licensesCertificates: Joi.array()
            .items(
              Joi.object({
                certificateName: Joi.string().allow(null).empty('').optional(),
                issuer: Joi.string().allow(null).empty('').optional(),
                dateIssued: Joi.string().allow(null).empty('').optional(),
                expiryDate: Joi.string().allow(null).empty('').optional(),
                file_path: Joi.string().max(555).allow(null).empty('').optional(),
                credential_url: Joi.string().allow(null).empty('').optional(),
                credential_id: Joi.string().allow(null).empty('').optional(),
              })
                .allow(null)
                .empty('')
                .optional(),
            )
            .allow(null)
            .empty('')
            .optional(),
            agreeToTerms: Joi.boolean().required(),
        }),
      },
      response: {
        status: {
          201: Joi.object().unknown(),
          400: Joi.object().unknown(),
          500: Joi.object().unknown(),
          404: Joi.object().unknown(),
          409: Joi.object().unknown(),
          401: Joi.object().unknown(),
          403: Joi.object().unknown(),
          422: Joi.object().unknown(),
        },
      },
      handler: async (request: Request, h: ResponseToolkit) => {
  try {
    const transaction = await sequelize.transaction();
    try {
      const { userId } = request.auth.credentials as { userId: number };
      const {
        personalInformation,
        services = [],
        languages = [],
        preferences = {},
        bankInformation = {},
        education = [],
        experience = [],
        licensesCertificates = [],
        agreeToTerms,
      } = request.payload as any;

      if (!agreeToTerms) {
        return h
          .response({ message: 'You must agree to the terms', isError: true })
          .code(400);
      }

      if (personalInformation?.phoneNumber) {
        const isPhoneNumberAlready = await User.findOne({
          where: { phoneNumber: personalInformation.phoneNumber },
        });
      }

      const user = await User.findOne({ where: { userId }, transaction });
      if (!user) {
        return h.response({ isError: true, message: 'User not found' }).code(400);
      }

      // Update user details
      await user.update(
        {
          firstName: personalInformation.firstName,
          lastName: personalInformation.lastName,
          countryCode: personalInformation.countryCode,
          phoneNumber: personalInformation.phoneNumber,
          email: personalInformation.email,
        },
        { transaction },
      );

      // Fetch or create consultant
      let consultant = await Consultant.findOne({ where: { userId }, transaction });
      const consultantPayload = {
        industryName: personalInformation.industryName,
        image: personalInformation.image,
        resume: personalInformation.resume,          // ADDED
        gender: personalInformation.gender,
        dateOfBirth: personalInformation.dateOfBirth,
        country: personalInformation.country,
        headLine: personalInformation.headLine,
        description: personalInformation.about,
        consultationFee: preferences.consultationFee,
        slotDuration: preferences.slotDuration,
        startTime: preferences.workingHours?.startTime,
        endTime: preferences.workingHours?.endTime,
        breakStartTime: preferences.breakTime?.startTime,
        breakEndTime: preferences.breakTime?.endTime,
        workingDays: preferences.workingDays?.join(','),
        bankAccountName: bankInformation.bankAccountName,
        accountTitle: bankInformation.accountTitle,
        accountNumber: bankInformation.accountNumber,
        firebaseKey: personalInformation.firebaseKey,
        agreeToTerms: agreeToTerms,     
        approvalStatus: 'pending' as const,             // ADDED
      };

      consultant = consultant
        ? await consultant.update(consultantPayload, { transaction })
        : await Consultant.create({ ...consultantPayload, userId }, { transaction });

      // Delete existing related entries
      await Promise.all([
        ConsultantService.destroy({ where: { consultantId: consultant.consultantId }, transaction }),
        UserLanguage.destroy({ where: { userId: consultant.userId }, transaction }),
        ConsultantExperience.destroy({ where: { consultantId: consultant.consultantId }, transaction }),
        ConsultantEducation.destroy({ where: { consultantId: consultant.consultantId }, transaction }),
        ...(licensesCertificates ? [LicensesCertificates.destroy({ where: { consultantId: consultant.consultantId }, transaction })] : []),
      ]);

      // Insert new related entries
      const createPromises = [
  ...(services || []).map((serviceId: number) =>
    ConsultantService.create({ serviceId, consultantId: consultant.consultantId }, { transaction })
  ),
  ...(languages || []).map((language: any) =>
    UserLanguage.create({ userId: consultant.userId, languageId: language.languageId, level: language.level }, { transaction })
  ),
  ...(experience || []).map((exp: any) =>
    ConsultantExperience.create({ ...exp, consultantId: consultant.consultantId }, { transaction })
  ),
  ...(education || []).map((edu: any) =>
    ConsultantEducation.create({ ...edu, consultantId: consultant.consultantId }, { transaction })
  ),
];


      const licensesRows = [];
      if (Array.isArray(licensesCertificates)) {
        for (const lic of licensesCertificates) {
          if (!lic || typeof lic !== 'object') continue;

          const values = Object.values(lic);
          const hasNonEmpty = values.some((v) => v !== null && v !== '');
          if (!hasNonEmpty) continue;

          const certificateName = lic.certificateName || lic.certificate_name || null;
          const issuer = lic.issuer || null;

          if (!certificateName && !issuer) {
            await transaction.rollback();
            return h
              .response({
                message: 'Invalid license/certificate data: certificateName or issuer required.',
                isError: true,
              })
              .code(400);
          }

          licensesRows.push({
            certificateName,
            issuer,
            dateIssued: lic.dateIssued || null,
            expiryDate: lic.expiryDate || null,
            file_path: lic.file_path && lic.file_path !== '' ? lic.file_path : null,
            credential_url: lic.credential_url || null,
            credential_id: lic.credential_id || null,
            consultantId: consultant.consultantId,
          });
        }
      }

      if (licensesRows.length) {
        await LicensesCertificates.bulkCreate(licensesRows, { transaction });
      }

      await Promise.all(createPromises);
      await transaction.commit();

      // Send registration email
      if (request.headers?.locale === 'ar') {
        sendConsultantRegistrationEmailAr(`${user.email}`, `${user.firstName} ${user.lastName}`);
      } else {
        sendConsultantRegistrationEmail(`${user.email}`, `${user.firstName} ${user.lastName}`);
      }

      return h
        .response({
          message: 'Onboarding completed successfully! Your details have been updated.',
          isError: false,
          data: {
            consultantId: consultant.consultantId,
            services,
          },
        })
        .code(201);
    } catch (err: any) {
      console.error('Onboarding error:', err);
      await transaction.rollback();
      return h
        .response({
          message: 'An error occurred during onboarding. Please try again.',
          isError: true,
          statusCode: 500,
          errorDetails: err.message,
        })
        .code(500);
    }
  } catch (err: any) {
    console.error('Outer error:', err);
    return h
      .response({
        message: 'An unexpected error occurred. Please try again.',
        isError: true,
        statusCode: 500,
        errorDetails: err.message,
      })
      .code(500);
  }
},
    },
  },
{
  path: '/updateProfile',
  method: 'PATCH',
  options: {
    description: 'Update Consultant Profile',
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['consultant', 'admin'] }],
    },
    validate: {
      payload: Joi.object({
        personalInformation: Joi.object({
          image: Joi.string().allow(null).empty(''),
          firstName: Joi.string(),
          lastName: Joi.string(),
          phoneNumber: phoneNumberJoiObject,
          gender: Joi.string().valid('Male', 'Female', 'Other'),
          dateOfBirth: Joi.date().iso(),
          country: Joi.string(),
          headLine: Joi.string().max(255).allow(null).empty('').optional(),
          countryCode: countryCodeJoiObject,
          about: Joi.string().max(1000),
          resume: Joi.string().allow(null).empty('').optional(),
          firebaseKey: Joi.string().allow(null).empty(''),
          isNotification: Joi.boolean().optional(),
          currentLanguage: Joi.string().valid('ar', 'en').allow(null).empty('').optional(),
        }).min(1),
        services: Joi.array().items(Joi.number()),
        languages: Joi.array().items(
          Joi.object({
            languageId: Joi.number().required(),
            level: Joi.string().valid('Beginner', 'Intermediate', 'Advanced', 'Native').required(),
          })
        ),
        preferences: Joi.object({
          consultationFee: Joi.number().positive(),
          slotDuration: Joi.number().min(15).max(120),
          workingDays: Joi.array().items(
            Joi.object({
              day: Joi.string().valid('Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday').required(),
              workingHours: Joi.object({
                startTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).required(),
                endTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).required(),
              }).required(),
              breakTime: Joi.object({
                startTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).optional().allow(null).empty(''),
                endTime: Joi.string().pattern(/^([01]\d|2[0-3]):([0-5]\d)$/).optional().allow(null).empty(''),
              }).optional().allow(null),
            })
          ),
        }).min(1),
        bankInformation: Joi.object({
          bankAccountName: Joi.string().max(255),
          accountTitle: Joi.string().max(255),
          accountNumber: Joi.string().pattern(/^\d+$/),
        }).min(1),
        education: Joi.array().items(
          Joi.object({
            degree: Joi.string(),
            institution: Joi.string(),
            file_path: Joi.string().max(555).allow(null).empty('').optional(),
          }).min(1)
        ),
        experience: Joi.array().items(
          Joi.object({
            role: Joi.string(),
            company: Joi.string(),
            yearsOfExperience: Joi.number().positive(),
            description: Joi.string(),
            file_path: Joi.string().max(555).allow(null).empty('').optional(),
          }).min(1)
        ),
        licensesCertificates: Joi.array().items(
          Joi.object({
            certificateName: Joi.string(),
            issuer: Joi.string(),
            dateIssued: Joi.date().iso(),
            expiryDate: Joi.date().iso(),
            file_path: Joi.string().max(555).allow(null).empty('').optional(),
            credential_url: Joi.string().max(555).allow(null).empty('').optional(),
            credential_id: Joi.string().max(555).allow(null).empty('').optional(),
          }).min(1)
        ),
      }).min(1),
    },
    response: {
      status: {
        200: Joi.object({
          message: Joi.string().required(),
          isError: Joi.bool().required(),
        }),
        400: ValidationErrorResponseSchema,
        500: ValidationErrorResponseSchema,
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const transaction = await sequelize.transaction();
      try {
        const { userId } = request.auth.credentials as { userId: number };
        const payload = request.payload as any;

        const consultant = await Consultant.findOne({ where: { userId }, transaction });
        if (!consultant) throw new Error(request.i18n.consultant_not_found);

        const user = await User.findOne({ where: { userId }, transaction });
        if (!user) throw new Error('User not found');

        // ===== Personal Information =====
        if (payload.personalInformation) {
          const { personalInformation } = payload;

          const userUpdates: any = {};
          if (personalInformation.firstName) userUpdates.firstName = personalInformation.firstName;
          if (personalInformation.lastName) userUpdates.lastName = personalInformation.lastName;
          if (personalInformation.phoneNumber) userUpdates.phoneNumber = personalInformation.phoneNumber;
          if (personalInformation.countryCode) userUpdates.countryCode = personalInformation.countryCode;
          if (personalInformation.isNotification !== undefined) userUpdates.isNotification = personalInformation.isNotification;
          if (personalInformation.currentLanguage) userUpdates.currentLanguage = personalInformation.currentLanguage;

          if (Object.keys(userUpdates).length > 0) await user.update(userUpdates, { transaction });

          const consultantUpdates: any = {};
          if (personalInformation.image) consultantUpdates.image = personalInformation.image;
          if (personalInformation.gender) consultantUpdates.gender = personalInformation.gender;
          if (personalInformation.dateOfBirth) consultantUpdates.dateOfBirth = personalInformation.dateOfBirth;
          if (personalInformation.country) consultantUpdates.country = personalInformation.country;
          if (personalInformation.headLine) consultantUpdates.headLine = personalInformation.headLine;
          if (personalInformation.about) consultantUpdates.description = personalInformation.about;
          if (personalInformation.firebaseKey) consultantUpdates.firebaseKey = personalInformation.firebaseKey;
          if (personalInformation.resume) consultantUpdates.resume = personalInformation.resume;

          Object.keys(consultantUpdates).forEach(key => consultantUpdates[key] === undefined && delete consultantUpdates[key]);
          await consultant.update(consultantUpdates, { transaction });
        }

        // ===== Services =====
        if (payload.services) {
          await ConsultantService.destroy({ where: { consultantId: consultant.consultantId }, transaction });
          await Promise.all(payload.services.map((serviceId: number) =>
            ConsultantService.create({ serviceId, consultantId: consultant.consultantId }, { transaction })
          ));
        }

        // ===== Languages =====
        if (payload.languages) {
          await UserLanguage.destroy({ where: { userId: consultant.userId }, transaction });
          await Promise.all(payload.languages.map((lang: any) =>
            UserLanguage.create({ userId: consultant.userId, languageId: lang.languageId, level: lang.level }, { transaction })
          ));
        }

        // ===== Preferences (per-day working hours) =====
        if (payload.preferences?.workingDays) {
          const { workingDays } = payload.preferences;

          // Delete existing working hours for this consultant
          await ConsultantWorkingHours.destroy({ 
            where: { consultantId: consultant.consultantId }, 
            transaction 
          });

          // Insert new working hours for each day
          for (const daySchedule of workingDays) {
            await ConsultantWorkingHours.create({
              consultantId: consultant.consultantId,
              day: daySchedule.day,
              startTime: daySchedule.workingHours.startTime,
              endTime: daySchedule.workingHours.endTime,
              breakStartTime: daySchedule.breakTime?.startTime || null,
              breakEndTime: daySchedule.breakTime?.endTime || null,
            }, { transaction });
          }

          // Update consultant table with basic preferences
          const consultantUpdates: any = {};
          consultantUpdates.workingDays = workingDays.map((d: any) => d.day).join(',');
          if (payload.preferences.consultationFee !== undefined) {
            consultantUpdates.consultationFee = payload.preferences.consultationFee;
          }
          if (payload.preferences.slotDuration !== undefined) {
            consultantUpdates.slotDuration = payload.preferences.slotDuration;
          }

          await consultant.update(consultantUpdates, { transaction });
        } else if (payload.preferences) {
          // Update only consultationFee and slotDuration if no workingDays provided
          const consultantUpdates: any = {};
          if (payload.preferences.consultationFee !== undefined) {
            consultantUpdates.consultationFee = payload.preferences.consultationFee;
          }
          if (payload.preferences.slotDuration !== undefined) {
            consultantUpdates.slotDuration = payload.preferences.slotDuration;
          }
          
          if (Object.keys(consultantUpdates).length > 0) {
            await consultant.update(consultantUpdates, { transaction });
          }
        }

        // ===== Bank Information =====
        if (payload.bankInformation) {
          const { bankInformation } = payload;
          const consultantUpdates: any = {
            bankAccountName: bankInformation.bankAccountName,
            accountTitle: bankInformation.accountTitle,
            accountNumber: bankInformation.accountNumber,
          };
          Object.keys(consultantUpdates).forEach(key => consultantUpdates[key] === undefined && delete consultantUpdates[key]);
          await consultant.update(consultantUpdates, { transaction });
        }

        // ===== Education =====
        if (payload.education) {
          await ConsultantEducation.destroy({ where: { consultantId: consultant.consultantId }, transaction });
          await Promise.all(payload.education.map((edu: any) =>
            ConsultantEducation.create({ ...edu, consultantId: consultant.consultantId }, { transaction })
          ));
        }

        // ===== Experience =====
        if (payload.experience) {
          await ConsultantExperience.destroy({ where: { consultantId: consultant.consultantId }, transaction });
          await Promise.all(payload.experience.map((exp: any) =>
            ConsultantExperience.create({ ...exp, consultantId: consultant.consultantId }, { transaction })
          ));
        }

        // ===== Licenses & Certificates =====
        if (payload.licensesCertificates) {
          await LicensesCertificates.destroy({ where: { consultantId: consultant.consultantId }, transaction });
          await Promise.all(payload.licensesCertificates.map((lic: any) =>
            LicensesCertificates.create({ ...lic, consultantId: consultant.consultantId }, { transaction })
          ));
        }

        await transaction.commit();

        return h.response({ message: 'Consultant profile updated successfully.', isError: false }).code(200);
      } catch (err) {
        await transaction.rollback();
        console.error('Consultant update error:', err);
        return h.response({ 
          message: 'An error occurred while updating the consultant profile.', 
          isError: true, 
          errorDetails: err instanceof Error ? err.message : err 
        }).code(500);
      }
    },
  },
},

{
  path: '/me',
  method: 'GET',
  options: {
    description: "Get the authenticated consultant's profile",
    auth: {
      strategies: ['jwt'],
      access: { scope: ['consultant', 'admin'] },
    },
    validate: {},
    response: {
      status: {
        200: Joi.object().unknown(),
        401: ValidationErrorResponseSchema,
        400: ValidationErrorResponseSchema,
        500: ValidationErrorResponseSchema,
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userId } = request.auth.credentials as { userId: number };

        const consultant: any = await Consultant.findOne({
          where: { userId },
          attributes: {
            include: [
              [
                Sequelize.literal(`(
                  SELECT COALESCE(AVG(r.rating), 0)
                  FROM ratings r
                  WHERE r.consultant_id = "Consultant".consultant_id
                )::DECIMAL(10,2)`),
                'averageRating',
              ],
              [
                Sequelize.literal(`(
                  SELECT COUNT(*)
                  FROM ratings r
                  WHERE r.consultant_id = "Consultant".consultant_id
                )`),
                'ratingCount',
              ],
            ],
          },
          include: [
            { 
              model: ConsultantService, 
              as: 'consultantServices', 
              attributes: ['serviceId'], 
              include: [{ 
                model: Service, 
                as: 'service', 
                attributes: ['name', 'serviceId', 'level'] 
              }] 
            },
            { 
              model: User, 
              as: 'user', 
              attributes: ['userName','email','firstName','lastName','phoneNumber','countryCode','loginWith'], 
              include: [{ 
                model: UserLanguage, 
                as: 'userLanguages', 
                attributes: ['languageId','level'], 
                include: [{ 
                  model: Language, 
                  as: 'language', 
                  attributes: ['title'] 
                }] 
              }] 
            },
            { 
              model: ConsultantEducation, 
              as: 'educations', 
              attributes: ['degree','institution','file_path'] 
            },
            { 
              model: ConsultantExperience, 
              as: 'experiences', 
              attributes: ['role','company','yearsOfExperience','description','file_path'] 
            },
            { 
              model: LicensesCertificates, 
              as: 'licensesCertificates', 
              attributes: ['certificateName','issuer','dateIssued','expiryDate','file_path','credential_url','credential_id'] 
            },
            { 
              model: ConsultantWorkingHours, 
              as: 'workingHours', 
              attributes: ['day','startTime','endTime','breakStartTime','breakEndTime'] 
            },
          ],
        });

        if (!consultant) {
          return h.response({ isError: true, message: 'Consultant profile not found' }).code(404);
        }

        const { averageRating, ratingCount } = consultant.get({ plain: true });

        const workingHours =
          consultant.workingHours && consultant.workingHours.length > 0
            ? consultant.workingHours.map((wh: any) => ({
                day: wh.day || '',
                workingHours: {
                  startTime: wh.startTime || '',
                  endTime: wh.endTime || '',
                },
                breakTime: {
                  startTime: wh.breakStartTime || '',
                  endTime: wh.breakEndTime || '',
                },
              }))
            : [];

        const response = {
          consultantId: consultant.consultantId,
          personalInformation: {
            image: consultant.image,
            resume: consultant.resume,
            firstName: consultant.user?.firstName || '',
            lastName: consultant.user?.lastName || '',
            userName: consultant.user?.userName || '',
            status: consultant.status,
            approvalStatus: consultant.approvalStatus,
            email: consultant.user?.email || '',
            loginWith: consultant.user?.loginWith || '',
            phoneNumber: consultant.user?.phoneNumber || '',
            countryCode: consultant.user?.countryCode || '',
            gender: consultant.gender,
            dateOfBirth: consultant.dateOfBirth,
            country: consultant.country,
            headLine: consultant.headLine,
            about: consultant.description,
            walletAmount: consultant.walletAmount,
            agreeToTerms: consultant.agreeToTerms,
            contractStatus: consultant.contractStatus,
          },
          services: consultant.consultantServices?.map((cs: any) => ({
            serviceId: cs.service?.serviceId || 0,
            name: cs.service?.name || '',
            level: cs.service?.level || '',
          })) || [],
          languages: consultant.user?.userLanguages?.map((ul: any) => ({
            languageId: ul.languageId,
            level: ul.level,
            title: ul.language?.title || '',
          })) || [],
          preferences: {
            consultationFee: consultant.consultationFee || 0,
            platformFee: consultant.platformFee || 0,
            slotDuration: consultant.slotDuration || 30,
            workingDays: workingHours,
          },
          bankInformation: {
            bankAccountName: consultant.bankAccountName || '',
            accountTitle: consultant.accountTitle || '',
            accountNumber: consultant.accountNumber || '',
          },
          education: consultant.educations?.map((edu: any) => ({
            degree: edu.degree || '',
            institution: edu.institution || '',
            file_path: edu.file_path || '',
          })) || [],
          experience: consultant.experiences?.map((exp: any) => ({
            role: exp.role || '',
            company: exp.company || '',
            yearsOfExperience: exp.yearsOfExperience || 0,
            description: exp.description || '',
            file_path: exp.file_path || '',
          })) || [],
          licensesCertificates: consultant.licensesCertificates?.map((lic: any) => ({
            certificateName: lic.certificateName || '',
            issuer: lic.issuer || '',
            dateIssued: lic.dateIssued || null,
            expiryDate: lic.expiryDate || null,
            file_path: lic.file_path || '',
            credential_url: lic.credential_url || '',
            credential_id: lic.credential_id || '',
          })) || [],
          averageRating: averageRating || '0.00',
          ratingCount: ratingCount || 0,
        };

        return h.response(response).code(200);
      } catch (err: any) {
        console.error('Error fetching consultant profile:', err);
        return h.response({ 
          isError: true, 
          message: 'An error occurred while fetching the consultant profile.', 
          errorDetails: process.env.ENVIRONMENT === 'development' ? err : undefined 
        }).code(500);
      }
    },
  },
},

  {
  path: '',
  method: 'GET',
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      console.log('🔵 Consultants GET handler called with params:', request.query);
      
      const params = request.query as IQueryConsultant;
      const pageSize = Math.min(Number(params.pageSize) || 20, 1000);
      const curPage = Number(params.page) || 0;

      // Initialize base where conditions
      let consultantWhere: any = {};
      let conditions: any[] = [];
      let serviceFilterCondition: any = {};

      // Handle search query
      if (params.searchQuery) {
        const searchPattern = `%${params.searchQuery}%`;

        consultantWhere = {
          [Op.or]: [
            { headLine: { [Op.iLike]: searchPattern } }, 
            { '$user.first_name$': { [Op.iLike]: searchPattern } }, 
            { '$user.last_name$': { [Op.iLike]: searchPattern } }
          ],
        };
      }

      // Handle service filter - UPDATED WITH LOGGING
      if (params.serviceIds) {
        console.log('🟡 Processing serviceIds:', params.serviceIds);
        
        const serviceIds = Array.isArray(params.serviceIds) 
          ? params.serviceIds.map(id => Number(id))
          : params.serviceIds.split(',').map(id => Number(id));
        
        console.log('🟡 Parsed serviceIds:', serviceIds);
        
        // Find all matching services and their children
        const allServices = await Service.findAll({
          where: {
            [Op.or]: [
              { serviceId: { [Op.in]: serviceIds } },
              { parentId: { [Op.in]: serviceIds } }
            ]
          },
          attributes: ['serviceId', 'level']
        });
        
        console.log('🟡 Found services:', allServices.map(s => ({ id: s.serviceId, level: s.level })));
        
        // ONLY use level 2 services (exclude level 1 parents)
        const level2ServiceIds = allServices
          .filter(s => s.level === 2)
          .map(s => s.serviceId);
        
        console.log('🟡 Level 2 service IDs:', level2ServiceIds);
        
        // Only set filter if we have level 2 services
        if (level2ServiceIds.length > 0) {
          serviceFilterCondition.serviceId = { 
            [Op.in]: level2ServiceIds 
          };
          console.log('🟡 Service filter condition set:', serviceFilterCondition);
        } else {
          console.log('🟡 No level 2 services found, skipping service filter');
        }
      }

      // Combine conditions if any additional conditions are present
      if (conditions.length > 0) {
        consultantWhere = {
          [Op.and]: [consultantWhere, ...conditions.map((condition) => Sequelize.literal(condition))],
        };
      }

      const hasServiceFilter = Object.keys(serviceFilterCondition).length > 0;
      console.log('🟡 Has service filter:', hasServiceFilter);
      console.log('🟡 Consultant where:', consultantWhere);

      // Define the common include configuration
      const includeConfig = [
        {
          model: User,
          where: { status: true, is_deleted: false },
          as: 'user',
          attributes: [],
          required: true,
        },
        {
          model: ConsultantService,
          as: 'consultantServices',
          attributes: [],
          required: hasServiceFilter,
          where: hasServiceFilter ? serviceFilterCondition : undefined,
        },
      ];

      consultantWhere = { ...consultantWhere, approvalStatus: 'approved' };
      
      console.log('🟡 About to execute count query');
      
      // Count Query
      const countQuery = Consultant.count({
        where: consultantWhere,
        include: includeConfig,
        distinct: true,
      });

      console.log('🟡 About to execute rows query');

      // Row Query with actual data retrieval
      const rowsQuery = Consultant.findAll({
        where: consultantWhere,
        include: [
          {
            where: { status: true, is_deleted: false },
            model: User,
            as: 'user',
            attributes: ['userName', 'firstName', 'lastName', 'roleId', 'status'],
            required: true,
          },
          {
            model: ConsultantService,
            as: 'consultantServices',
            attributes: [],
            required: hasServiceFilter,
            where: hasServiceFilter ? serviceFilterCondition : undefined,
          },
        ],
        attributes: [
          [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
          [Sequelize.col('Consultant.user_id'), 'userId'],
          [Sequelize.col('Consultant.working_days'), 'workingDays'],
          [Sequelize.col('Consultant.platform_fee'), 'platformFee'],
          [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
          [Sequelize.col('Consultant.head_line'), 'headLine'],
          [Sequelize.col('Consultant.image'), 'image'],
          [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
          [
            Sequelize.literal(`
            CAST(
              ROUND(
                COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) +
                (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                2
              ) AS NUMERIC
            )
          `),
            'consultationFee',
          ],
          [
            Sequelize.literal(`
              (SELECT 
                COALESCE(AVG(r.rating), 0) 
               FROM ratings r 
               WHERE r.consultant_id = "Consultant".consultant_id
              )::DECIMAL(10,2)
            `),
            'averageRating',
          ],
          [Sequelize.literal('(SELECT  COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
        ],
        offset: curPage * pageSize,
        limit: pageSize,
      });

      console.log('🟡 Executing queries in parallel');

      // Resolve rows and count
      const [count, rows] = await Promise.all([countQuery, rowsQuery]);

      console.log('🟢 Queries executed successfully. Count:', count, 'Rows:', rows.length);

      // Transform rows to plain objects and combine fields
      const plainRows = rows.map((row) => {
        const plain = row.get({ plain: true });
        return plain;
      });

      return h.response({
        results: plainRows,
        total: count,
        page: curPage,
        pageSize: pageSize,
        isError: false,
      });
    } catch (err: any) {
      console.error('🔴 Error in consultants handler:', err);
      console.error('🔴 Error name:', err.name);
      console.error('🔴 Error message:', err.message);
      console.error('🔴 Error stack:', err.stack);
      
      const errors = err?.errors as BaseError[];
      if (errors) {
        err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
      }
      
      return h
        .response({
          isError: true,
          message: err.message,
          errorDetails: process.env.ENVIRONMENT === 'development' ? {
            name: err.name,
            message: err.message,
            stack: err.stack,
            errors: errors
          } : {},
        })
        .code(500);
    }
  },
  options: {
    description: 'List of all Consultant',
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['consultant', 'customer', 'admin'] }],
    },
    validate: {
      query: consultantQueryValidator,
    },
    response: {
      status: {
        200: Joi.object({
          results: Joi.array().items(
            Joi.object({
              consultantId: Joi.number().required(),
              userId: Joi.number().allow(null).optional(),
              headLine: Joi.string().allow(null).optional(),
              firstName: Joi.string().allow(null).optional(),
              lastName: Joi.string().allow(null).optional(),
              platformFee: Joi.number().allow(null).optional(),
              consultationFee: Joi.number().allow(null).optional(),
              slotDuration: Joi.number().allow(null).optional(),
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
  path: '/{consultantId}',
  method: 'GET',
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const consultantId = request.params.consultantId;

      // Fetch consultant with related data, including Services through ConsultantService
      const consultant: any = await Consultant.findOne({
        attributes: [
          [Sequelize.col('Consultant.consultant_id'), 'consultantId'],
          [Sequelize.col('Consultant.gender'), 'gender'],
          [Sequelize.col('Consultant.description'), 'description'],
          // REMOVED: break_end_time, break_start_time, start_time, end_time
          // These fields don't exist in the consultants table anymore
          [
            Sequelize.literal(`
              CAST(
                ROUND(
                  COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) + 
                  (COALESCE("Consultant"."consultation_fee"::NUMERIC, 0) * COALESCE("Consultant"."platform_fee"::NUMERIC, 0) / 100),
                  2
                ) AS NUMERIC
              )
            `),
            'consultationFee',
          ],
          [
            Sequelize.literal(`
              (SELECT 
                COALESCE(AVG(r.rating), 0) 
               FROM ratings r 
               WHERE r.consultant_id = "Consultant".consultant_id
              )::DECIMAL(10,2)
            `),
            'averageRating',
          ],
          [Sequelize.literal('(SELECT COUNT(*) FROM ratings r WHERE r.consultant_id = "Consultant".consultant_id)'), 'ratingCount'],
          [Sequelize.col('Consultant.consultation_fee'), 'consultantFee'],
          [Sequelize.col('Consultant.image'), 'image'],
          [Sequelize.col('Consultant.country'), 'country'],
          [Sequelize.col('Consultant.date_of_birth'), 'dateOfBirth'],
          [Sequelize.col('Consultant.account_title'), 'accountTitle'],
          [Sequelize.col('Consultant.bank_account_name'), 'bankAccountName'],
          [Sequelize.col('Consultant.account_number'), 'accountNumber'],
          [Sequelize.col('Consultant.working_days'), 'workingDays'],
          [Sequelize.col('Consultant.slot_duration'), 'slotDuration'],
          [Sequelize.col('Consultant.education'), 'education'],
          [Sequelize.col('Consultant.profession'), 'profession'],
          [Sequelize.col('Consultant.head_line'), 'headLine'],
          [Sequelize.col('Consultant.user_id'), 'userId'],
          [Sequelize.col('Consultant.industry_name'), 'industryName'],
          [Sequelize.col('Consultant.firebase_key'), 'firebaseKey'],
        ],
        where: { consultantId },
        include: [
          {
            model: User,
            as: 'user',
            attributes: { exclude: ['password'] },
            include: [
              {
                model: UserLanguage,
                as: 'userLanguages',
                attributes: ['userLanguageId', 'level'],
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
            model: ConsultantEducation,
            as: 'educations',
            attributes: ['degree', 'institution', 'file_path'],
          },
          {
            model: ConsultantService,
            as: 'consultantServices',
            attributes: [['consultant_service_id', 'consultantServiceId']],
            include: [
              {
                model: Service,
                as: 'service',
                attributes: ['serviceId', 'name', 'level', 'nameAr'],
              },
            ],
          },
          {
            model: ConsultantExperience,
            as: 'experiences',
            attributes: [['experience_id', 'experienceId'], 'role', 'company', ['years_of_experience', 'yearsOfExperience'], 'description', 'file_path'],
          },
          {
            model: LicensesCertificates,
            as: 'licensesCertificates',
            attributes: ['certificateName', 'issuer', 'dateIssued', 'expiryDate', 'file_path', 'credential_url', 'credential_id'],
          },
          // ADDED: Include working hours from the separate table
          {
            model: ConsultantWorkingHours,
            as: 'workingHours',
            attributes: ['day', 'startTime', 'endTime', 'breakStartTime', 'breakEndTime'],
          },
        ],
      });

      if (!consultant) {
        return h.response({ isError: true, message: 'Invalid consultant ID' }).code(404);
      }

      // Format the response data
      const formattedConsultant = {
        consultantId: consultant.consultantId,
        gender: consultant.gender,
        country: consultant.country,
        dateOfBirth: consultant.dateOfBirth,
        image: consultant.image,
        description: consultant.description,
        // REMOVED: breakEndTime, breakStartTime, startTime, endTime
        // These are now in workingHours array
        consultationFee: consultant.consultationFee,
        consultantFee: consultant.get('consultantFee'),
        averageRating: consultant.get('averageRating'),
        ratingCount: consultant.get('ratingCount'),
        accountTitle: consultant.accountTitle,
        bankAccountName: consultant.bankAccountName,
        accountNumber: consultant.accountNumber,
        workingDays: consultant.workingDays,
        slotDuration: consultant.slotDuration,
        education: consultant.education,
        profession: consultant.profession,
        headLine: consultant.headLine,
        userId: consultant.userId,
        industryName: consultant.industryName,
        firebaseKey: consultant.firebaseKey,
        // ADDED: Working hours array
        workingHours: consultant.workingHours?.map((wh: any) => ({
          day: wh.day,
          startTime: wh.startTime,
          endTime: wh.endTime,
          breakStartTime: wh.breakStartTime,
          breakEndTime: wh.breakEndTime,
        })) || [],
        user: {
          userId: consultant.user?.userId || null,
          firstName: consultant.user?.firstName || null,
          email: consultant.user?.email || null,
          countryCode: consultant.user?.countryCode || null,
          phoneNumber: consultant.user?.phoneNumber || null,
          lastName: consultant.user?.lastName || null,
          userName: consultant.user?.userName || null,
          loginWith: consultant.user?.loginWith || null,
          UserLanguages: consultant.user?.userLanguages?.map((Language: any) => ({
            languageId: Language.languageId,
            title: Language.language?.title || null,
            Language: Language.language,
            level: Language.level || null,
          })),
        },
        educations:
          consultant.educations?.map((edu: any) => ({
            degree: edu.degree,
            institution: edu.institution,
            file_path: edu.file_path,
          })) || [],
        consultantServices: consultant.consultantServices.map((service: any) => {
          return {
            serviceId: service.serviceId,
            consultantServiceId: service.consultantServiceId,
            service: {
              serviceId: service.service?.serviceId || null,
              name: service.service?.name || null,
              nameAr: service.service?.nameAr || null,
              level: service.service?.level || null,
            },
          };
        }),
        licensesCertificates:
          consultant.licensesCertificates?.map((lic: any) => ({
            certificateName: lic.certificateName,
            issuer: lic.issuer,
            dateIssued: lic.dateIssued,
            expiryDate: lic.expiryDate,
            file_path: lic.file_path,
            credential_url: lic.credential_url,
            credential_id: lic.credential_id,
          })) || [],
        experiences:
          consultant.experiences?.map((experience: any) => ({
            experienceId: experience.experienceId,
            role: experience.role,
            company: experience.company,
            yearsOfExperience: experience.yearsOfExperience,
            description: experience.description,
            filePath: experience.file_path,
          })) || [],
      };

      return h
        .response({
          isError: false,
          message: 'Consultant fetched successfully',
          data: formattedConsultant,
        })
        .code(200);
    } catch (err: any) {
      console.error('Error in /GET {consultantId} endpoint:', err);
      return h
        .response({
          isError: true,
          message: 'An error occurred while fetching consultant details.',
          errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
        })
        .code(500);
    }
  },
  options: {
    description: 'Get consultant By ID',
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['consultant', 'customer', 'admin'] }],
    },
    validate: {
      params: consultantParamValidator,
    },
    response: {
      status: {
        200: Joi.object().unknown(),
        404: ValidationErrorResponseSchema,
        400: ValidationErrorResponseSchema,
        500: ValidationErrorResponseSchema,
      },
    },
  },
},
  {
    path: '/{consultantId}',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let where: any = {};

        const consultant = await Consultant.findOne({
          where: {
            consultantId: request.params.consultantId,
            ...where,
          },
        });

        if (!consultant) {
          return h.response({ isError: true, message: 'Invalid consultant ID' }).code(404);
        }

        await consultant.destroy();

        return h.response({ isError: false, message: 'consultant Deleted Successfully' }).code(202);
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
      description: 'Delete consultant By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['user'] }],
      },
      validate: {
        params: consultantParamValidator,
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
          400: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },

  {
    path: '/withdraw',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const userId = request.auth.credentials?.userId as number;

        const consultant = await Consultant.findOne({ where: { userId } });

        if (!consultant) {
          return h.response({ isError: true, message: request.i18n.consultant_not_found }).code(404);
        }

        const { consultantId } = consultant;

        const { amount } = request.payload as any;

        if (amount <= 0) {
          return h.response({ isError: true, message: 'Amount must be greater than zero' }).code(400);
        }

        if (consultant.walletAmount && consultant.walletAmount < amount) {
          return h.response({ isError: true, message: 'Amount must be greater than wallet amount' }).code(400);
        }

        await WithdrawRequest.create({
          consultantId,
          amount,
          status: 'pending',
        });

        consultant.walletAmount = consultant.walletAmount ? consultant.walletAmount - amount : 0;
        await consultant.save();

        const userEmail = request.auth.credentials?.email as string;

        const consultantData = await User.findOne({
          where: {
            userId: userId,
          },
        });

        if (consultantData?.email) {
          if (consultantData.currentLanguage === 'ar') {
            sendConsultantWalletWitdrawEmailAr(consultantData.email, `${consultantData.firstName} ${consultantData.lastName}`, amount, convertToSaudiTime(new Date()));
          } else {
            sendConsultantWalletWitdrawEmail(consultantData.email, `${consultantData.firstName} ${consultantData.lastName}`, amount, convertToSaudiTime(new Date()));
          }
        }

        return h.response({ isError: false, message: 'Withdrawal request submitted successfully' }).code(200);
      } catch (err: any) {
        return h.response({ isError: true, message: err.message }).code(500);
      }
    },
    options: {
      description: 'Submit withdrawal request',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['consultant'] }],
      },
      validate: {
        payload: Joi.object({
          amount: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          400: Joi.object().unknown(),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
        },
      },
    },
  },

  {
    path: '/withdraw/{withdrawId}',
    method: 'PUT',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { withdrawRequestId } = request.params;

        const withdrawRequest = await WithdrawRequest.findOne({ where: { withdrawRequestId } });
        if (!withdrawRequest) {
          return h.response({ isError: true, message: 'Withdrawal request not found' }).code(404);
        }

        const { status, screenShot } = request.payload as any;
        if (!status && !screenShot) {
          return h.response({ isError: true, message: 'Status and screenshot are required' }).code(400);
        }

        if (status) {
          await withdrawRequest.update({ status });
        }

        if (screenShot) {
          await withdrawRequest.update({ screenShot });
        }

        return h.response({ isError: false, message: 'Withdrawal request updated successfully' }).code(200);
      } catch (err: any) {
        return h.response({ isError: true, message: err.message }).code(500);
      }
    },
    options: {
      description: 'Update withdrawal request',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: Joi.object({
          withdrawRequestId: Joi.number().required(),
        }),
        payload: Joi.object({
          status: Joi.string().valid('approved', 'rejected'),
          screenShot: Joi.string(),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          400: Joi.object().unknown(),
          404: Joi.object().unknown(),
          500: Joi.object().unknown(),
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

        const consultant = await Consultant.findOne({ where: { userId } });
        if (!consultant) {
          return h.response({ message: request.i18n.consultant_not_found, isError: true }).code(404);
        }

        // Create a new ContactMessage
        const contactMessage = await ContactMessage.create({
          subject,
          description,
          consultantId: consultant.consultantId,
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
        access: [{ scope: ['consultant'] }],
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
];
