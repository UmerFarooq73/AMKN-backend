import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import * as ExcelJS from 'exceljs';
import { BaseError, Op, Sequelize, Transaction } from 'sequelize';
import { countryCodeJoiObject, phoneNumberJoiObject } from '../../../constants';
import { Booking } from '../../../models/booking';
import { BookingPayment } from '../../../models/bookingPayment';
import { BookingReportAttachment } from '../../../models/BookingReportAttachment';
import { BookingStatusHistory } from '../../../models/bookingStatusHistory';
import { Consultant, ConsultantWorkingHours } from '../../../models/consultant';
import { ConsultantEducation } from '../../../models/consultantEducation';
import { ConsultantExperience } from '../../../models/consultantExperience';
import { ConsultantService } from '../../../models/consultantService';
import { ConsultationConsultantRequirement } from '../../../models/consultationConsultantRequirement';
import { ConsultationRequest } from '../../../models/consultationRequest';
import { Customer } from '../../../models/customer';
import { CustomerInterest } from '../../../models/customerInterest';
import { ContactMessage } from '../../../models/customerMessage';
import { IService, IQueryService } from './../interface/service';
import { Escrow } from '../../../models/escrow';
import { Language } from '../../../models/language';
import { LicensesCertificates } from '../../../models/licensesCertificates';
import { Rating } from '../../../models/rating';
import { Service } from '../../../models/service';
import { SystemConfiguration } from '../../../models/systemConfiguration';
import { UserLanguage } from '../../../models/userLanguage';
import { WalletTransaction } from '../../../models/walletTransaction';
import { WithdrawRequest } from '../../../models/withDrawRequest';
import { sendConsultantApproveEmail, sendConsultantApproveEmailAr, sendConsultantRejectEmail, sendConsultantRejectEmailAr } from '../../../service/mail';
import { pushNotificationService } from '../../../service/pushNotification';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
import { User } from './../../../models/user';
import { userParamValidator } from './../validator/user';
import { DataDeletionRequest } from '../../../models/deleteRequest';
import { serviceQueryValidator, servicePayloadValidator, serviceParamValidator } from './../validator/service';
import bcrypt from 'bcrypt';
import { UserContract } from '../../../models/userContract';
import { error } from 'console';


const moment = require('moment');
const Joi = require('joi');

export const AdminRoutes: ServerRoute[] = [
  {
    path: '/withdraw/admin',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { withdrawRequestId, status, comment } = request.payload as any;

        // Find the withdrawal request
        const withdrawRequest = await WithdrawRequest.findByPk(withdrawRequestId);
        if (!withdrawRequest) {
          return h.response({ isError: true, message: 'Withdraw request not found' }).code(404);
        }

        if (withdrawRequest.status !== 'pending') {
          return h.response({ isError: true, message: 'Withdraw request already processed' }).code(400);
        }

        if (status === 'approved') {
          const consultant = await Consultant.findByPk(withdrawRequest.consultantId);
          if (!consultant) {
            return h.response({ isError: true, message: request.i18n.consultant_not_found }).code(404);
          }

          // Debit the consultant's wallet
          await WalletTransaction.create({
            action: 'debit',
            consultantId: withdrawRequest.consultantId,
            amount: withdrawRequest.amount,
            comment: 'Withdrawal approved',
            status: 'completed',
          });
        } else if (status === 'rejected') {
          const consultant = await Consultant.findByPk(withdrawRequest.consultantId);
          if (!consultant) {
            return h.response({ isError: true, message: request.i18n.consultant_not_found }).code(404);
          }

          // Debit the consultant's wallet
          await WalletTransaction.create({
            action: 'credit',
            consultantId: withdrawRequest.consultantId,
            amount: withdrawRequest.amount,
            comment: 'Withdrawal request rejected',
            status: 'completed',
          });

          let totalAmount = consultant.walletAmount ? Number(consultant.walletAmount) + Number(withdrawRequest.amount) : withdrawRequest.amount;
          consultant.walletAmount = totalAmount;
          await consultant.save();
        }
        // Update the withdrawal request status
        await withdrawRequest.update({
          status,
          comment,
        });

        return h
          .response({
            isError: false,
            message: `Withdrawal request ${status} successfully.`,
          })
          .code(200);
      } catch (err: any) {
        return h.response({ isError: true, message: err.message }).code(500);
      }
    },
    options: {
      description: 'Approve or reject a withdrawal request',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        payload: Joi.object({
          withdrawRequestId: Joi.number().required(),
          status: Joi.string().valid('approved', 'rejected').required(),
          comment: Joi.string().optional(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
          }),
        },
      },
    },
  },
  {
    path: '/approveConsultant/{consultantId}',
    method: 'PATCH',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const consultantId = Number(request.params.consultantId);
        const { platformFee, consultationFee } = request.payload as { platformFee: number; consultationFee: number };

        if (!platformFee || !consultationFee || platformFee < 0 || consultationFee < 0) {
          return h
            .response({
              isError: true,
              message: 'Platform fee and consultation fee are required and should be positive.',
            })
            .code(400);
        }

        const consultantWithUser = await Consultant.findOne({
          where: { consultantId },
          include: [{ model: User, as: 'user' }],
        });

        if (!consultantWithUser?.user) {
          return h
            .response({
              isError: true,
              message: request.i18n.invalid_user_id,
            })
            .code(404);
        }

        await Consultant.update({ platformFee, consultationFee, status: true,approvalStatus: 'approved'}, { where: { consultantId } });

        const updatedConsultantWithUser = await Consultant.findOne({
          where: { consultantId },
          include: [{ model: User, as: 'user' }],
        });

        if (!updatedConsultantWithUser?.user) {
          return h
            .response({
              isError: true,
              message: 'Error fetching updated consultant details.',
            })
            .code(404);
        }

        const { email, firstName, lastName } = updatedConsultantWithUser.user;
        sendConsultantApproveEmail(`${email}`, `${firstName} ${lastName}`);

        return h
          .response({
            isError: false,
            message: 'User status updated to true successfully',
            data: updatedConsultantWithUser.get({ plain: true }),
          })
          .code(200);
      } catch (err: any) {
        const errorDetails = err?.errors?.map((e: BaseError) => e.message).join(', ') || err.message;

        return h
          .response({
            isError: true,
            message: `Error: ${errorDetails}`,
            errorDetails: process.env.ENVIRONMENT === 'development' ? err : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Update User Status to True',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: userParamValidator,
        payload: Joi.object({
          platformFee: Joi.number().required(),
          consultationFee: Joi.number().required(),
        }),
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object().unknown(),
          }),
          404: ValidationErrorResponseSchema,
          500: ValidationErrorResponseSchema,
        },
      },
    },
  },
 {
  path: '/consultants/{consultantId}',
  method: 'GET',
  options: {
    description: 'Admin - Get Consultant By ID with Comprehensive Details',
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      params: Joi.object({
        consultantId: Joi.number().integer().required(),
      }),
    },
    response: {
      status: {
        200: Joi.object().unknown(),
        404: Joi.object({
          isError: Joi.boolean().valid(true).required(),
          message: Joi.string().required(),
        }),
        500: Joi.object({
          isError: Joi.boolean().valid(true).required(),
          message: Joi.string().required(),
          errorDetails: Joi.any().optional(),
        }),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { consultantId } = request.params as { consultantId: number };

        const consultant: any = await Consultant.findOne({
          where: { consultantId },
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
              model: User,
              as: 'user',
              attributes: ['userId', 'userName', 'email', 'firstName', 'lastName', 'phoneNumber', 'countryCode', 'loginWith', 'status'],
              include: [
                {
                  model: UserLanguage,
                  as: 'userLanguages',
                  attributes: ['languageId', 'level'],
                  include: [
                    {
                      model: Language,
                      as: 'language',
                      attributes: ['title'],
                    },
                  ],
                },
              ],
            },
            {
              model: ConsultantService,
              as: 'consultantServices',
              attributes: ['consultantServiceId'],
              include: [
                {
                  model: Service,
                  as: 'service',
                  attributes: ['serviceId', 'name', 'level', 'parent_id'],
                },
              ],
            },
            {
              model: ConsultantEducation,
              as: 'educations',
              attributes: ['degree', 'institution', 'file_path'],
            },
            {
              model: ConsultantExperience,
              as: 'experiences',
              attributes: ['experienceId', 'role', 'company', 'yearsOfExperience', 'description', 'file_path'],
            },
            {
              model: LicensesCertificates,
              as: 'licensesCertificates',
              attributes: ['certificateName','issuer','dateIssued','expiryDate','file_path','credential_url','credential_id'],
            },
            {
              model: ConsultantWorkingHours,
              as: 'workingHours',
              attributes: ['day','startTime','endTime','breakStartTime','breakEndTime'],
            },
            {
              model: WalletTransaction,
              as: 'walletTransactions',
              attributes: ['walletTransactionId','action','amount','status','comment'],
            },
            {
              model: WithdrawRequest,
              as: 'withdrawRequestsConsultant',
              attributes: ['withdrawRequestId','amount','status','comment'],
            },
          ],
        });

        if (!consultant) {
          return h.response({ isError: true, message: 'Consultant not found' }).code(404);
        }

        const plainConsultant = consultant.get({ plain: true });

        const workingHours =
          consultant.workingHours?.map((wh: any) => ({
            day: wh.day || '',
            workingHours: { startTime: wh.startTime || '', endTime: wh.endTime || '' },
            breakTime: { startTime: wh.breakStartTime || '', endTime: wh.breakEndTime || '' },
          })) || [];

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
          walletTransactions: consultant.walletTransactions || [],
          withdrawRequests: consultant.withdrawRequestsConsultant || [],
          averageRating: plainConsultant.averageRating || '0.00',
          ratingCount: plainConsultant.ratingCount || 0,
        };

        return h.response({ isError: false, message: 'Consultant fetched successfully', data: response }).code(200);
      } catch (err: any) {
        console.error('Error fetching consultant profile:', err);
        return h.response({
          isError: true,
          message: 'An error occurred while fetching the consultant profile.',
          errorDetails: process.env.ENVIRONMENT === 'development' ? err : undefined,
        }).code(500);
      }
    },
  },
},

 {
  path: '/consultants/{consultantId}',
  method: 'PUT',
  options: {
    description: 'Admin - Update Consultant Profile by ID',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      params: Joi.object({
        consultantId: Joi.number().integer().required(),
      }),
      payload: Joi.object({
        status: Joi.boolean().optional(),
        approvalStatus: Joi.string().valid('pending', 'approved', 'rejected').optional(),
        personalInformation: Joi.object({
          image: Joi.string().allow(null).empty('').optional(),
          firstName: Joi.string().max(255).optional(),
          lastName: Joi.string().max(255).optional(),
          phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
          gender: Joi.string().valid('Male', 'Female', 'Other').optional(),
          dateOfBirth: Joi.date().optional(),
          country: Joi.string().max(255).allow(null).empty('').optional(),
          headLine: Joi.string().max(255).allow(null).empty('').optional(),
          countryCode: countryCodeJoiObject.allow(null).empty('').optional(),
          about: Joi.string().max(1000).allow(null).empty('').optional(),
        }),
        services: Joi.array().items(Joi.number().integer().positive()).optional(),
        languages: Joi.array()
          .items(
            Joi.object({
              languageId: Joi.number().integer().required(),
              level: Joi.string().valid('Beginner', 'Intermediate', 'Advanced', 'Native').required(),
            }),
          )
          .optional(),
        preferences: Joi.object({
          consultationFee: Joi.number().positive().optional(),
          slotDuration: Joi.number().min(15).max(120).optional(),
          platformFee: Joi.number().positive().optional(),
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
          ).optional(),
        }).min(1),
        bankInformation: Joi.object({
          bankAccountName: Joi.string().max(255).optional(),
          accountTitle: Joi.string().max(255).optional(),
          accountNumber: Joi.string().pattern(/^\d+$/).message('Account number must contain only digits').optional(),
        }).min(1),
        educations: Joi.array()
          .items(
            Joi.object({
              degree: Joi.string().max(555).optional(),
              institution: Joi.string().max(555).optional(),
              file_path: Joi.string().max(555).allow(null).empty('').optional(),
            }).min(1),
          )
          .optional(),
        experiences: Joi.array()
          .items(
            Joi.object({
              role: Joi.string().max(255).optional(),
              company: Joi.string().max(255).optional(),
              yearsOfExperience: Joi.number().positive().optional(),
              description: Joi.string().max(1000).optional(),
              file_path: Joi.string().max(555).allow(null).empty('').optional(),
            })
              .min(1)
              .unknown(),
          )
          .optional(),
        licensesCertificates: Joi.array()
          .items(
            Joi.object({
              certificateName: Joi.string().max(255).optional(),
              issuer: Joi.string().max(255).optional(),
              dateIssued: Joi.date().iso().optional(),
              expiryDate: Joi.date().iso().optional(),
              file_path: Joi.string().max(555).allow(null).empty('').optional(),
              credential_url: Joi.string().allow(null).empty('').optional(),
              credential_id: Joi.string().max(255).allow(null).empty('').optional(),
            }).min(1),
          )
          .optional(),
      })
        .min(1)
        .label('UpdateConsultantProfilePayload'),
      failAction: (request, h, err) => {
        throw err;
      },
    },
    response: {
      status: {
        200: Joi.object({
          message: Joi.string().required(),
          isError: Joi.bool().required(),
        }),
        400: Joi.object().unknown(),
        404: Joi.object().unknown(),
        403: Joi.object().unknown(),
        500: Joi.object().unknown(),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const transaction: Transaction | any = await Consultant.sequelize?.transaction();

      try {
        const { consultantId } = request.params as { consultantId: number };
        const payload = request.payload as any;

        // Fetch the consultant and user records
        const consultant = await Consultant.findOne({
          where: { consultantId },
          include: [
            {
              model: User,
              as: 'user',
            },
          ],
          transaction,
        });

        if (!consultant) {
          await transaction.rollback();
          return h
            .response({
              message: request.i18n.consultant_not_found,
              isError: true,
            })
            .code(404);
        }

        const user = consultant.user;
        if (!user) {
          await transaction.rollback();
          return h
            .response({
              message: request.i18n.consultant_not_found,
              isError: true,
            })
            .code(404);
        }

        if (payload.approvalStatus) {
          const consultantUpdates: Partial<Consultant> = {};
          consultantUpdates.approvalStatus = payload.approvalStatus;

          await consultant.update(consultantUpdates, { transaction });

          if (consultant.user?.email && consultant.user?.firstName && payload.approvalStatus == 'approved') {
            if (consultant.user?.currentLanguage === 'ar') {
              sendConsultantApproveEmailAr(consultant.user.email, `${user.firstName} ${user.lastName}`);
            } else {
              sendConsultantApproveEmail(consultant.user.email, `${user.firstName} ${user.lastName}`);
            }

            pushNotificationService.notifyConsultant({
              consultantId: consultant.consultantId,
              title: 'Account Approved ✅',
              body: 'Your account has been approved. You will start receiving consultation bookings soon!',
              titleAr: 'تمت الموافقة على الحساب ✅',
              bodyAr: 'تمت الموافقة على حسابك. ستبدأ في تلقي حجوزات الاستشارة قريبًا!',
            });
          } else if (consultant.user?.email && consultant.user?.firstName && payload.approvalStatus == 'rejected') {
            if (consultant.user?.currentLanguage === 'ar') {
              sendConsultantRejectEmailAr(consultant.user.email, `${user.firstName} ${user.lastName}`);
            } else {
              sendConsultantRejectEmail(consultant.user.email, `${user.firstName} ${user.lastName}`);
            }
          }
        }

        if (payload.status !== undefined) {
          user.status = payload.status;
          await user.save({ transaction });
        }

        // Update Personal Information
        if (payload.personalInformation) {
          const { personalInformation } = payload;

          // Update User model fields
          const userUpdates: Partial<User> = {};
          if (personalInformation.firstName) userUpdates.firstName = personalInformation.firstName;
          if (personalInformation.lastName) userUpdates.lastName = personalInformation.lastName;
          if (personalInformation.phoneNumber) userUpdates.phoneNumber = personalInformation.phoneNumber;
          if (personalInformation.countryCode) userUpdates.countryCode = personalInformation.countryCode;

          if (Object.keys(userUpdates).length > 0) {
            await user.update(userUpdates, { transaction });
          }

          // Update Consultant model fields
          const consultantUpdates: Partial<Consultant> = {
            image: personalInformation.image,
            gender: personalInformation.gender,
            dateOfBirth: personalInformation.dateOfBirth,
            country: personalInformation.country,
            headLine: personalInformation.headLine,
            description: personalInformation.about,
          };

          // Remove undefined properties
          Object.keys(consultantUpdates).forEach((key) => consultantUpdates[key as keyof Consultant] === undefined && delete consultantUpdates[key as keyof Consultant]);

          await consultant.update(consultantUpdates, { transaction });
        }

        // Update Services
        if (payload.services) {
          const { services } = payload;

          // Remove existing services
          await ConsultantService.destroy({
            where: { consultantId: consultant.consultantId },
            transaction,
          });

          // Add new services
          const newServices = services.map((serviceId: number) => ({
            serviceId,
            consultantId: consultant.consultantId,
          }));

          await ConsultantService.bulkCreate(newServices, { transaction });
        }

        // Update Languages
        if (payload.languages) {
          const { languages } = payload;

          // Remove existing languages
          await UserLanguage.destroy({
            where: { userId: consultant.userId },
            transaction,
          });

          // Add new languages
          const newLanguages = languages.map((languageData: any) => ({
            userId: consultant.userId,
            languageId: languageData.languageId,
            level: languageData.level,
          }));

          await UserLanguage.bulkCreate(newLanguages, { transaction });
        }

        // Update Preferences
        if (payload.preferences) {
          const { preferences } = payload;

          // Update general consultant fields
          const consultantUpdates: Partial<Consultant> = {};
          if (preferences.consultationFee !== undefined) consultantUpdates.consultationFee = preferences.consultationFee;
          if (preferences.slotDuration !== undefined) consultantUpdates.slotDuration = preferences.slotDuration;
          if (preferences.platformFee !== undefined) consultantUpdates.platformFee = preferences.platformFee;

          Object.keys(consultantUpdates).forEach(
            (key) => consultantUpdates[key as keyof Consultant] === undefined && delete consultantUpdates[key as keyof Consultant]
          );

          await consultant.update(consultantUpdates, { transaction });

          // ===== Working days and hours =====
          if (Array.isArray(preferences.workingDays)) {
            // Delete existing working hours
            await ConsultantWorkingHours.destroy({
              where: { consultantId: consultant.consultantId },
              transaction,
            });

            // Insert new working hours for each day
            for (const daySchedule of preferences.workingDays) {
              await ConsultantWorkingHours.create({
                consultantId: consultant.consultantId,
                day: daySchedule.day,
                startTime: daySchedule.workingHours.startTime,
                endTime: daySchedule.workingHours.endTime,
                breakStartTime: daySchedule.breakTime?.startTime || null,
                breakEndTime: daySchedule.breakTime?.endTime || null,
              }, { transaction });
            }

            // Update workingDays field in consultant table
            const workingDaysString = preferences.workingDays.map((d: any) => d.day).join(',');
            await consultant.update({ workingDays: workingDaysString }, { transaction });
          }
        }

        // Update Bank Information
        if (payload.bankInformation) {
          const { bankInformation } = payload;
          const consultantUpdates: Partial<Consultant> = {};

          if (bankInformation.bankAccountName) consultantUpdates.bankAccountName = bankInformation.bankAccountName;
          if (bankInformation.accountTitle) consultantUpdates.accountTitle = bankInformation.accountTitle;
          if (bankInformation.accountNumber) consultantUpdates.accountNumber = bankInformation.accountNumber;

          // Remove undefined properties
          Object.keys(consultantUpdates).forEach((key) => consultantUpdates[key as keyof Consultant] === undefined && delete consultantUpdates[key as keyof Consultant]);

          await consultant.update(consultantUpdates, { transaction });
        }

        // Update Education
        if (payload.educations) {
          const { educations } = payload;

          // Remove existing educations
          await ConsultantEducation.destroy({
            where: { consultantId: consultant.consultantId },
            transaction,
          });

          // Add new educations
          const newEducations = educations.map((edu: any) => ({
            consultantId: consultant.consultantId,
            degree: edu.degree,
            institution: edu.institution,
            file_path: edu.file_path,
          }));

          await ConsultantEducation.bulkCreate(newEducations, { transaction });
        }

        // Update Experience
        if (payload.experiences) {
          const { experiences } = payload;

          // Remove existing experiences
          await ConsultantExperience.destroy({
            where: { consultantId: consultant.consultantId },
            transaction,
          });

          // Add new experiences
          const newExperiences = experiences.map((exp: any) => ({
            consultantId: consultant.consultantId,
            role: exp.role,
            company: exp.company,
            yearsOfExperience: exp.yearsOfExperience,
            description: exp.description,
            file_path: exp.file_path,
          }));

          await ConsultantExperience.bulkCreate(newExperiences, { transaction });
        }

        // Update Licenses & Certifications
        if (payload.licensesCertificates) {
          const { licensesCertificates } = payload;

          // Remove existing licenses/certifications
          await LicensesCertificates.destroy({
            where: { consultantId: consultant.consultantId },
            transaction,
          });

          // Add new licenses/certifications
          const newLicensesCertificates = licensesCertificates.map((lic: any) => ({
            consultantId: consultant.consultantId,
            certificateName: lic.certificateName,
            issuer: lic.issuer,
            dateIssued: lic.dateIssued,
            expiryDate: lic.expiryDate,
            file_path: lic.file_path,
            credential_url: lic.credential_url,
            credential_id: lic.credential_id,
          }));

          await LicensesCertificates.bulkCreate(newLicensesCertificates, { transaction });
        }

        // Commit the transaction
        await transaction.commit();

        return h
          .response({
            message: 'Consultant profile updated successfully.',
            isError: false,
          })
          .code(200);
      } catch (err) {
        // Rollback the transaction in case of error
        await transaction.rollback();
        console.error('Admin Consultant update error:', err);

        if (err instanceof Joi.ValidationError) {
          return h
            .response({
              message: 'Validation Error',
              isError: true,
              errorDetails: err,
            })
            .code(400);
        }

        return h
          .response({
            message: 'An error occurred while updating the consultant profile.',
            isError: true,
            errorDetails: err instanceof Error ? err.message : 'Unknown error',
          })
          .code(500);
      }
    },
  },
},

{
  method: 'DELETE',
  path: '/deleteConsultant/{consultantId}',
  options: {
    description: 'Admin - Delete consultant and all related data',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      params: Joi.object({
        consultantId: Joi.number().integer().required(),
      }),
    },
    response: {
      status: {
        200: Joi.object({
          message: Joi.string().required(),
          isError: Joi.boolean().required(),
        }),
        404: Joi.object({
          message: Joi.string().required(),
          isError: Joi.boolean().required(),
        }),
        500: Joi.object({
          message: Joi.string().required(),
          isError: Joi.boolean().required(),
          errorDetails: Joi.any().optional(),
        }),
      },
    },
  },
  handler: async (request: Request, h: ResponseToolkit) => {
    const transaction: Transaction | undefined = await Consultant.sequelize?.transaction();

    try {
      const { consultantId } = request.params as { consultantId: number };

      // Fetch consultant with user
      const consultant = await Consultant.findOne({
        where: { consultantId },
        include: [{ model: User, as: 'user' }],
        transaction,
      });

      if (!consultant) {
        await transaction?.rollback();
        return h
          .response({ message: 'Consultant not found', isError: true })
          .code(404);
      }

      const userId = consultant.userId;

      // Delete related tables first
      if (userId) {
        await UserLanguage.destroy({ where: { userId }, transaction });
      }

      await ConsultantEducation.destroy({ where: { consultantId }, transaction });
      await ConsultantService.destroy({ where: { consultantId }, transaction });
      await ConsultantExperience.destroy({ where: { consultantId }, transaction });
      await LicensesCertificates.destroy({ where: { consultantId }, transaction });
      await WalletTransaction.destroy({ where: { consultantId }, transaction });
      await WithdrawRequest.destroy({ where: { consultantId }, transaction });

      // Delete consultant
            await Booking.destroy({ where: { consultantId }, transaction });
      await Consultant.destroy({ where: { consultantId }, transaction });

      await UserContract.destroy({
  where: { userId },
  transaction,
});


      // Delete user if exists
      if (userId) {
        await User.destroy({ where: { userId: userId }, transaction });
      }

      await transaction?.commit();
      return h
        .response({ message: 'Consultant and all related data deleted successfully', isError: false })
        .code(200);
    } catch (err) {
      await transaction?.rollback();
      console.error('Admin delete consultant error:', err);
      return h
        .response({
          message: 'An error occurred while deleting the consultant',
          isError: true,
          errorDetails: err instanceof Error ? err.message : 'Unknown error',
        })
        .code(500);
    }
  },
},


  {
    path: '/services',
    method: 'POST',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IService;
const { name, parentId, icon } = payload;

const service = await Service.create({
  name,
  parentId: parentId || null,
  icon: icon || null,
  level: parentId ? 2 : 1,  // <-- set level correctly
});
        return h.response({ isError: false, message: 'Service has been created successfully.', data: service.get({ plain: true }) }).code(201);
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
      description: 'Add Service',
      auth: {
        strategies: ['jwt'],
 access: [{ scope: ['admin'] }],
      },
      validate: {
        payload: servicePayloadValidator,
      },
      response: {
        status: {
          201: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            data: Joi.object({
              serviceId: Joi.number().required(),
              name: Joi.string().required(),
              level: Joi.number().allow(null).optional(),
              parentId: Joi.number().allow(null).optional(),
              icon: Joi.string().allow(null).empty('').optional(),
              serviceCount: Joi.number(),
              service_1Count: Joi.number(),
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
  method: 'DELETE',
  path: '/services/{id}',
  options: {
    auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
    validate: {
      params: Joi.object({
        id: Joi.number().required(),
      }),
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { id } = request.params as any;

        // Delete all subdomains first (children)
        await Service.destroy({ where: { parentId: id } });
        // Then delete the parent service
        await Service.destroy({ where: { serviceId: id } });

        return h.response({ message: 'Service deleted', isError: false }).code(200);
      } catch (err) {
        console.error('Delete service error:', err);
        return h.response({ message: 'Failed to delete service', isError: true }).code(500);
      }
    },
  },
},

{
  method: 'GET',
  path: '/services',
  options: {
    auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
    handler: async (_request: Request, h: ResponseToolkit) => {
      try {
        // Option 1: If you have the association defined in your Service model
        const services = await Service.findAll({
          where: { parentId: null },
          include: [
            { 
              model: Service, 
              as: 'subServices', // or 'children' - whatever you named it in your model association
              required: false 
            }
          ],
        });

        return h.response({ data: services, isError: false }).code(200);
      } catch (err) {
        console.error('Fetch services error:', err);
        console.error('Error details:', error); // Add more detailed error logging
        
        // Option 2: Fallback without include if association is not defined
        try {
          const services = await Service.findAll({
            where: { parentId: null },
          });
          
          // Manually fetch subservices for each parent
          const servicesWithChildren = await Promise.all(
            services.map(async (service: any) => {
              const subServices = await Service.findAll({
                where: { parentId: service.serviceId }
              });
              return {
                ...service.toJSON(),
                subServices: subServices
              };
            })
          );
          
          return h.response({ data: servicesWithChildren, isError: false }).code(200);
        } catch (fallbackErr) {
          console.error('Fallback fetch error:', fallbackErr);
          return h.response({ message: 'Failed to fetch services', isError: true }).code(500);
        }
      }
    },
  },
},

{
  method: 'GET',
  path: '/services/all',
  options: {
    auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
    handler: async (_request: Request, h: ResponseToolkit) => {
      try {
        const services = await Service.findAll({
          order: [['parentId', 'ASC'], ['name', 'ASC']],
        });

        return h.response({ data: services, isError: false }).code(200);
      } catch (err) {
        console.error('Fetch all services error:', err);
        return h.response({ message: 'Failed to fetch all services', isError: true }).code(500);
      }
    },
  },
},

{
  method: 'GET',
  path: '/services/{id}',
  options: {
    auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
    validate: {
      params: Joi.object({
        id: Joi.number().required(),
      }),
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { id } = request.params as any;

        const service = await Service.findByPk(id);
        
        if (!service) {
          return h.response({ message: 'Service not found', isError: true }).code(404);
        }

        // Get child services
        const subServices = await Service.findAll({
          where: { parentId: id }
        });

        return h.response({ 
          data: {
            ...service.toJSON(),
            subServices
          }, 
          isError: false 
        }).code(200);
      } catch (err) {
        console.error('Fetch service error:', err);
        return h.response({ message: 'Failed to fetch service', isError: true }).code(500);
      }
    },
  },
},

{
  method: 'PUT',
  path: '/services/{id}',
  options: {
    auth: { strategies: ['jwt'], access: [{ scope: ['admin'] }] },
    validate: {
      params: Joi.object({
        id: Joi.number().required(),
      }),
      payload: Joi.object({
        name: Joi.string().required(),
        parentId: Joi.number().optional().allow(null),
      }),
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { id } = request.params as any;
        const { name, parentId } = request.payload as any;

        const service = await Service.findByPk(id);
        
        if (!service) {
          return h.response({ message: 'Service not found', isError: true }).code(404);
        }

        // Prevent circular reference (service being its own parent)
        if (parentId === id) {
          return h.response({ message: 'Service cannot be its own parent', isError: true }).code(400);
        }

        await service.update({
          name,
          parentId: parentId || null,
        });

        return h.response({ message: 'Service updated', data: service, isError: false }).code(200);
      } catch (err) {
        console.error('Update service error:', err);
        return h.response({ message: 'Failed to update service', isError: true }).code(500);
      }
    },
  },
},

{
  method: 'POST',
  path: '/users',
  options: {
    description: 'Admin - Add new AMKN user',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      payload: Joi.object({
        firstName: Joi.string().required(),
        lastName: Joi.string().required(),
        email: Joi.string().email().required(),
        phoneNumber: Joi.string().optional(),
        password: Joi.string().min(6).required(),
      }),
    },
    response: {
      status: {
        201: Joi.object({
          message: Joi.string().required(),
          userId: Joi.number().required(),
          isError: Joi.boolean().required(),
        }),
        400: Joi.object({
          message: Joi.string().required(),
          isError: Joi.boolean().required(),
        }),
        500: Joi.object({
          message: Joi.string().required(),
          isError: Joi.boolean().required(),
          errorDetails: Joi.any().optional(),
        }),
      },
    },
  },
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const { firstName, lastName, email, phoneNumber, password } = request.payload as any;

      const existingUser = await User.findOne({ where: { userName: email } });
      if (existingUser) {
        return h
          .response({ message: 'User with this email already exists', isError: true })
          .code(400);
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = await User.create({
        firstName,
        lastName,
        userName: email,
        email,
        phoneNumber: phoneNumber || null,
        password: hashedPassword,
        roleId: 1, // admin
        status: true,
        lastLogin: new Date(),
        isLogin: false,
        isNotification: true,
      });

      return h
        .response({ message: 'AMKN user created successfully', userId: newUser.userId, isError: false })
        .code(201);

    } catch (err) {
      console.error('Admin add AMKN user error:', err);
      return h
        .response({
          message: 'An error occurred while creating the AMKN user',
          isError: true,
          errorDetails: err instanceof Error ? err.message : 'Unknown error',
        })
        .code(500); 
    }
  },
},

{
  method: 'GET',
  path: '/users',
  options: {
    description: 'Admin - Get all users',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      query: Joi.object({
        page: Joi.number().integer().min(0).default(0),
        pageSize: Joi.number().integer().min(1).max(100).default(10),
        search: Joi.string().optional(),
      }),
    },
    response: {
      status: {
        200: Joi.object({
          data: Joi.array().items(
            Joi.object({
              userId: Joi.number().required(),
              firstName: Joi.string().required(),
              lastName: Joi.string().required(),
              email: Joi.string().required(),
              phoneNumber: Joi.string().allow(null),
              roleId: Joi.number().required(),
              status: Joi.boolean().required(),
              createdAt: Joi.date().required(),
            }).unknown(true)
          ),
          total: Joi.number().required(),
          isError: Joi.boolean().required(),
        }),
      },
    },
  },

  handler: async (request: Request, h: ResponseToolkit) => {
  try {
    const { page, pageSize, search } = request.query as any;

    const where: any = {
  [Op.and]: [{ roleId: 1 }] 
};

if (search) {
  where[Op.and].push({
    [Op.or]: [
      { firstName: { [Op.iLike]: `%${search}%` } },
      { lastName: { [Op.iLike]: `%${search}%` } },
      { email: { [Op.iLike]: `%${search}%` } },
    ],
  });
}


    const { rows, count } = await User.findAndCountAll({
      where,
      offset: page * pageSize,
      limit: pageSize,
      order: [['createdAt', 'DESC']],
      attributes: { exclude: ['password'] },
    });

    const plainRows = rows.map(row => row.toJSON());

    return h.response({
      data: plainRows,
      total: count,
      isError: false,
    }).code(200);

  } catch (err) {
    console.error('Get users error:', err);
    return h.response({
      message: 'Failed to fetch users',
      isError: true,
    }).code(500);
  }
}

},

{
  method: 'PUT',
  path: '/users/{userId}',
  options: {
    description: 'Admin - Update user',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      params: Joi.object({
        userId: Joi.number().integer().required(),
      }),
      payload: Joi.object({
        firstName: Joi.string().optional(),
        lastName: Joi.string().optional(),
        email: Joi.string().email().optional(),
        phoneNumber: Joi.string().allow(null).optional(),
        password: Joi.string().min(6).optional(),
        role: Joi.string().valid('amkn', 'admin').optional(),
        status: Joi.boolean().optional(),
      }),
    },
  },

  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const { userId } = request.params as any;
      const payload = request.payload as any;

      const user = await User.findByPk(userId);
      if (!user) {
        return h.response({
          message: 'User not found',
          isError: true,
        }).code(404);
      }

      // Check email uniqueness
      if (payload.email) {
        const emailExists = await User.findOne({
          where: { email: payload.email, userId: { [Op.ne]: userId } },
        });
        if (emailExists) {
          return h.response({
            message: 'Email already in use',
            isError: true,
          }).code(400);
        }
      }

      if (payload.password) {
        payload.password = await bcrypt.hash(payload.password, 10);
      }

      if (payload.role) {
        payload.roleId = payload.role === 'admin' ? 2 : 1;
        delete payload.role;
      }

      await user.update(payload);

      return h.response({
        message: 'User updated successfully',
        isError: false,
      }).code(200);

    } catch (err) {
      console.error('Update user error:', err);
      return h.response({
        message: 'Failed to update user',
        isError: true,
      }).code(500);
    }
  },
},

{
  method: 'DELETE',
  path: '/users/{userId}',
  options: {
    description: 'Admin - Delete user completely',
    tags: ['api', 'admin'],
    auth: {
      strategies: ['jwt'],
      access: [{ scope: ['admin'] }],
    },
    validate: {
      params: Joi.object({
        userId: Joi.number().integer().required(),
      }),
    },
  },

  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const { userId } = request.params as any;

      const user = await User.findByPk(userId);
      if (!user) {
        return h.response({
          message: 'User not found',
          isError: true,
        }).code(404);
      }

      await user.destroy(); // hard delete

      return h.response({
        message: 'User deleted successfully',
        isError: false,
      }).code(200);

    } catch (err) {
      console.error('Delete user error:', err);
      return h.response({
        message: 'Failed to delete user',
        isError: true,
      }).code(500);
    }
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
        status,
      } = request.query as {
        serviceId?: string;
        page?: number;
        pageSize?: number;
        sortBy?: string;
        sortOrder?: 'ASC' | 'DESC';
        search?: string;
        status?: string;
      };

      const offset = (page - 1) * pageSize;
      const limit = pageSize;

      const where: any = {};
      if (status) where.approvalStatus = status;

      // Search conditions
      if (search) {
        const terms = search.trim().split(/\s+/).filter(Boolean);
        where[Op.or] = terms.flatMap(term => [
          { '$user.first_name$': { [Op.iLike]: `%${term}%` } },
          { '$user.last_name$': { [Op.iLike]: `%${term}%` } },
          { '$user.email$': { [Op.iLike]: `%${term}%` } },
          { '$user.user_name$': { [Op.iLike]: `%${term}%` } },
          { headLine: { [Op.iLike]: `%${term}%` } },
        ]);
      }

      // Build base includes for filtering
      const baseIncludes = [
        {
          model: User,
          as: 'user',
          attributes: [],
          required: true,
        },
      ];

      if (serviceId) {
        baseIncludes.push({
          model: ConsultantService,
          as: 'consultantServices',
          where: { serviceId: { [Op.in]: serviceId.split(',').map(id => Number(id)) } },
          required: true,
          attributes: [],
        } as any);
      }

      // Sorting for ID query
      const order: any[] = [];
      if (search) {
        const esc = search.replace(/'/g, "''");
        const rank = `(CASE WHEN "user"."first_name" ILIKE '%${esc}%' THEN 1 ELSE 0 END) + 
                      (CASE WHEN "user"."last_name" ILIKE '%${esc}%' THEN 1 ELSE 0 END) + 
                      ((CASE WHEN "Consultant"."head_line" ILIKE '%${esc}%' THEN 1 ELSE 0 END) * 0.5)`;
        order.push([Sequelize.literal(rank), 'DESC']);
      }
      if (sortBy === 'firstName') {
        order.push([{ model: User, as: 'user' }, 'firstName', sortOrder]);
      } else {
        order.push([sortBy, sortOrder]);
      }

      // STEP 1: Get paginated consultant IDs (avoids row multiplication)
      const consultantIds = await Consultant.findAll({
        where,
        include: baseIncludes,
        attributes: ['consultantId'],
        offset,
        limit,
        order,
        subQuery: false,
        raw: true,
      });

      const ids = consultantIds.map((c: any) => c.consultantId);

      // STEP 2: Get total count
      const totalCount = await Consultant.count({
        where,
        include: baseIncludes,
        distinct: true,
        col: 'consultant_id', // Use actual database column name
      });

      // STEP 3: Fetch full data for the paginated IDs
      const include = [
        {
          model: User,
          as: 'user',
          attributes: ['userId', 'firstName', 'lastName', 'userName', 'email', 'phoneNumber', 'countryCode', 'status'],
          include: [
            {
              model: UserLanguage,
              as: 'userLanguages',
              attributes: ['languageId', 'level'],
              include: [
                {
                  model: Language,
                  as: 'language',
                  attributes: ['title'],
                },
              ],
            },
          ],
          required: true,
        },
        {
          model: ConsultantService,
          as: 'consultantServices',
          attributes: ['serviceId'],
          include: [
            {
              model: Service,
              as: 'service',
              attributes: ['name', 'level', 'serviceId'],
            },
          ],
          required: false,
        },
        {
          model: ConsultantWorkingHours,
          as: 'workingHours',
          attributes: ['day', 'startTime', 'endTime', 'breakStartTime', 'breakEndTime'],
          required: false,
        },
        {
          model: UserContract,
          as: 'contracts',
          attributes: ['status', 'signedAt', 'pdfFilePath', 'contractId', 'consultantId'],
          required: false,
        },
        {
          model: Rating,
          as: 'ratings',
          attributes: [],
          required: false,
        },
        {
          model: ConsultantEducation,
          as: 'educations',
          attributes: ['degree', 'institution', 'file_path'],
          required: false,
        },
        {
          model: ConsultantExperience,
          as: 'experiences',
          attributes: ['role', 'company', 'yearsOfExperience', 'description', 'file_path'],
          required: false,
        },
        {
          model: LicensesCertificates,
          as: 'licensesCertificates',
          attributes: ['certificateName', 'issuer', 'dateIssued', 'expiryDate', 'file_path', 'credential_url', 'credential_id'],
          required: false,
        },
      ];

      const rows = ids.length > 0 ? await Consultant.findAll({
        where: {
          consultantId: { [Op.in]: ids }
        },
        include,
        order, // Apply same ordering to maintain consistency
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
      }) : [];

      // Map consultants like /me
      const consultants = rows.map((c: any) => {
        const plain = c.get({ plain: true });
        const workingHours =
          plain.workingHours && plain.workingHours.length > 0
            ? plain.workingHours.map((wh: any) => ({
                day: wh.day || '',
                workingHours: { startTime: wh.startTime || '', endTime: wh.endTime || '' },
                breakTime: { startTime: wh.breakStartTime || '', endTime: wh.breakEndTime || '' },
              }))
            : [];

        return {
          consultantId: plain.consultantId,
          personalInformation: {
            image: plain.image,
            resume: plain.resume,
            firstName: plain.user?.firstName || '',
            lastName: plain.user?.lastName || '',
            userName: plain.user?.userName || '',
            status: plain.status,
            approvalStatus: plain.approvalStatus,
            email: plain.user?.email || '',
            loginWith: plain.user?.loginWith || '',
            phoneNumber: plain.user?.phoneNumber || '',
            countryCode: plain.user?.countryCode || '',
            gender: plain.gender,
            dateOfBirth: plain.dateOfBirth,
            country: plain.country,
            headLine: plain.headLine,
            about: plain.description,
            walletAmount: plain.walletAmount,
            agreeToTerms: plain.agreeToTerms,
            contractStatus: plain.contractStatus,
          },
          services: plain.consultantServices?.map((cs: any) => ({
            serviceId: cs.service?.serviceId || 0,
            name: cs.service?.name || '',
            level: cs.service?.level || '',
          })) || [],
          languages: plain.user?.userLanguages?.map((ul: any) => ({
            languageId: ul.languageId,
            level: ul.level,
            title: ul.language?.title || '',
          })) || [],
          preferences: {
            consultationFee: plain.consultationFee || 0,
            platformFee: plain.platformFee || 0,
            slotDuration: plain.slotDuration || 30,
            workingDays: workingHours,
          },
          bankInformation: {
            bankAccountName: plain.bankAccountName || '',
            accountTitle: plain.accountTitle || '',
            accountNumber: plain.accountNumber || '',
          },
          education: plain.educations || [],
          experience: plain.experiences || [],
          licensesCertificates: plain.licensesCertificates || [],
          averageRating: plain.averageRating || '0.00',
          ratingCount: plain.ratingCount || 0,
        };
      });

      return h.response({
        results: consultants,
        total: totalCount,
        page,
        pageSize,
        isError: false,
      });
    } catch (err: any) {
      console.error('Error fetching consultants:', err);
      return h.response({
        isError: true,
        message: 'An error occurred while fetching consultants.',
        errorDetails: process.env.ENVIRONMENT === 'development' ? err : undefined,
      }).code(500);
    }
  },
  options: {
    description: 'Get list of consultants with full profile like /me',
    auth: { strategies: ['jwt'], access: { scope: ['customer', 'admin'] } },
    validate: {
      query: Joi.object({
        serviceId: Joi.string().optional(),
        page: Joi.number().integer().min(1).default(1),
        pageSize: Joi.number().integer().min(1).max(100).default(20),
        sortBy: Joi.string().valid('consultantId', 'firstName', 'createdAt').default('createdAt'),
        sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
        search: Joi.string().optional().allow(null, '').description('Search term for name or headline'),
        status: Joi.string().valid('approved', 'pending', 'rejected').optional().allow(null, ''),
      }),
      failAction: async (request, h, err) =>
        h.response({ isError: true, message: 'Invalid request params', validation: err?.message }).code(400).takeover(),
    },
  },
},


  {
    path: '/getAllCustomersBy',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let {
          serviceId,
          page = 1,
          pageSize = 10,
          sortBy = 'customerId',
          sortOrder = 'ASC',
          search,
          accountType,
          isFirstBookingDiscountApplied,
        } = request.query as {
          serviceId?: string;
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
          search?: string;
          accountType?: string;
          isFirstBookingDiscountApplied?: string;
        };

        // Pagination
        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const userInclude: any = {
          model: User,
          as: 'user',
          attributes: { exclude: ['password'] },
          include: [
            {
              model: UserLanguage,
              as: 'userLanguages',
              include: [{ model: Language, as: 'language' }],
            },
          ],
        };

        const where: any = {};

        // Filtering by accountType
        if (accountType) {
          where.accountType = {
            [Op.iLike]: `%${accountType}%`,
          };
        }

        // Filter by isFirstBookingDiscountApplied
        if (isFirstBookingDiscountApplied !== undefined) {
          where.isFirstBookingDiscountApplied = isFirstBookingDiscountApplied === 'true';
        }

        // If serviceId is a column on Customer, filter it here
        if (serviceId) {
          where.serviceId = {
            [Op.in]: serviceId.split(',').map((id) => parseInt(id, 10)),
          };
        }

        // Validate sortBy to prevent SQL injection
        const validSortByFields = ['customerId', 'accountType', 'country', 'dob', 'firebaseKey'];
        if (!validSortByFields.includes(sortBy)) {
          sortBy = 'customerId';
        }

        // Define the order
        const order = [[sortBy, sortOrder]];

        // Build user where clause if search is provided
        let userWhere: any = {};
        if (search) {
          const searchTerms = search.trim().split(/\s+/).filter(Boolean);
          userWhere = {
            [Op.and]: searchTerms.map((term: string) => ({
              [Op.or]: [{ first_name: { [Op.iLike]: `%${term}%` } }, { last_name: { [Op.iLike]: `%${term}%` } }, { email: { [Op.iLike]: `%${term}%` } }],
            })),
          };
          userInclude.required = true;
          userInclude.where = userWhere; // Apply the userWhere conditions here
        } else {
          userInclude.required = false;
        }

        const { rows: customers, count } = await Customer.findAndCountAll({
          where,
          offset,
          limit,
          // distinct ensures proper counting when including associations
          distinct: true,
          include: [
            userInclude,
            {
              model: CustomerInterest,
              as: 'customerInterests',
              include: [
                {
                  model: Service,
                  as: 'service',
                },
              ],
              required: false,
            },
            {
              model: Booking,
              as: 'bookings',
            },
          ],
        });
        const filteredCustomers = search ? customers.filter((c) => c.user !== null) : customers;

        return h.response({
          results: filteredCustomers,
          total: search ? filteredCustomers.length : count,
          page,
          pageSize,
          totalPages: search ? Math.ceil(filteredCustomers.length / pageSize) : Math.ceil(count / pageSize),
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching customers:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching customers.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
    options: {
      description: 'Get list of customers with optional filtering, pagination, sorting, and search by first_name, last_name, or email',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['customer', 'admin'] },
      },
      validate: {
        query: Joi.object({
          serviceId: Joi.string().optional(),
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('customerId', 'accountType', 'country', 'dob', 'firebaseKey').default('customerId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
          search: Joi.string().optional().allow(null).empty(''),
          accountType: Joi.string().optional().allow(null).empty(''),
          isFirstBookingDiscountApplied: Joi.string().optional(),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
    method: 'GET',
    path: '/consultants/download/xls',
    options: {
      description: 'Download list of consultants as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const consultants: any = await Consultant.findAll({
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['first_name', 'last_name', 'email', 'phone_number'],
            },
          ],
          order: [['consultantId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Consultants');

        worksheet.columns = [
          { header: 'Consultant ID', key: 'consultantId', width: 15 },
          { header: 'First Name', key: 'firstName', width: 20 },
          { header: 'Last Name', key: 'lastName', width: 20 },
          { header: 'Date of Birth', key: 'dateOfBirth', width: 20 },
          { header: 'Email', key: 'email', width: 30 },
          { header: 'Phone Number', key: 'phoneNumber', width: 20 },
          { header: 'Country', key: 'country', width: 20 },
          { header: 'Headline', key: 'headLine', width: 30 },
          { header: 'Consultation Fee', key: 'consultationFee', width: 20 },
          { header: 'Platform Fee', key: 'platformFee', width: 20 },

          { header: 'Status', key: 'status', width: 15 },
        ];

        for (let c of consultants) {
          c = c.toJSON();
          worksheet.addRow({
            consultantId: c.consultantId,
            firstName: c.user?.first_name || '',
            lastName: c.user?.last_name || '',
            email: c.user?.email || '',
            phoneNumber: c.user?.phone_number || '',
            country: c.country || '',
            status: c.status ? 'Approved' : 'Pending',
            headLine: c.headLine || '',
            consultationFee: c.consultationFee?.toString() || '0',
            platformFee: c.platformFee?.toString() || '0',
            dateOfBirth: c.dateOfBirth ? c.dateOfBirth.toISOString().split('T')[0] : '',
          });
        }

        // Prepare to send file as response
        const buffer = await workbook.xlsx.writeBuffer();

        return h
          .response(buffer)
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .header('Content-Disposition', 'attachment; filename="consultants.xlsx"');
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/consultees/download/xls',
    options: {
      description: 'Download list of customers as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const customers: any = await Customer.findAll({
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['first_name', 'last_name', 'email', 'phone_number'],
            },
          ],
          order: [['customerId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Customers');

        worksheet.columns = [
          { header: 'Customer ID', key: 'customerId', width: 15 },
          { header: 'First Name', key: 'firstName', width: 20 },
          { header: 'Last Name', key: 'lastName', width: 20 },
          { header: 'Email', key: 'email', width: 30 },
          { header: 'Phone Number', key: 'phoneNumber', width: 20 },
          { header: 'Account Type', key: 'accountType', width: 20 },
          { header: 'Country', key: 'country', width: 20 },
          { header: 'Date of Birth', key: 'dob', width: 20 },
          { header: 'Blocked', key: 'isBlocked', width: 10 },
          { header: 'First Booking Discount Applied', key: 'isFirstBookingDiscountApplied', width: 30 },
        ];

        for (let c of customers) {
          c = c.toJSON();
          const user = c.user || {};

          worksheet.addRow({
            customerId: c.customerId,
            firstName: user.first_name || '',
            lastName: user.last_name || '',
            email: user.email || '',
            phoneNumber: user.phone_number || '',
            accountType: c.accountType || '',
            country: c.country || '',
            dob: c.dob ? c.dob.toISOString().split('T')[0] : '',
            isBlocked: c.isBlocked ? 'Yes' : 'No',
            isFirstBookingDiscountApplied: c.isFirstBookingDiscountApplied ? 'Yes' : 'No',
          });
        }

        worksheet.getRow(1).font = { bold: true };

        worksheet.columns.forEach((column: any) => {
          let maxLength = 10;
          column.eachCell({ includeEmpty: true }, (cell: any) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
              maxLength = columnLength;
            }
          });
          column.width = maxLength < 30 ? maxLength : 30;
        });

        const buffer = await workbook.xlsx.writeBuffer();

        return h.response(buffer).type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('Content-Disposition', 'attachment; filename="customers.xlsx"');
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
          })
          .code(500);
      }
    },
  },

  {
    method: 'GET',
    path: '/booking/{consulteeId}/download/xls',
    options: {
      description: 'Download all bookings for a consultee as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { consulteeId } = request.params as { consulteeId: string };
        const consulteeIdNum = parseInt(consulteeId, 10);
        if (isNaN(consulteeIdNum)) {
          return h
            .response({
              isError: true,
              message: 'Invalid consultee ID.',
            })
            .code(400);
        }

        const bookings: any = await Booking.findAll({
          where: { customerId: consulteeIdNum },
          include: [
            {
              model: Customer,
              as: 'customer',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email', 'phone_number'],
                },
              ],
            },
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email', 'phone_number'],
                },
              ],
            },
          ],
          order: [['bookingId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Bookings');

        worksheet.columns = [
          { header: 'Booking ID', key: 'bookingId', width: 15 },
          { header: 'Increment ID', key: 'incrementId', width: 20 },
          { header: 'Status', key: 'status', width: 15 },
          { header: 'Customer Username', key: 'customerUserName', width: 25 },
          { header: 'Consultant Username', key: 'consultantUserName', width: 25 },
          { header: 'Customer Name', key: 'customerName', width: 20 },
          { header: 'Consultant Name', key: 'consultantName', width: 20 },
          { header: 'Industry Name', key: 'industryName', width: 20 },
          { header: 'Platform Fee', key: 'platformFee', width: 15 },
          { header: 'VAT', key: 'vat', width: 10 },
          { header: 'Grand Total', key: 'grandTotal', width: 15 },
          { header: 'Total Paid', key: 'totalPaid', width: 15 },
          { header: 'Total Refunded', key: 'totalRefunded', width: 15 },
          { header: 'Start Time', key: 'startTime', width: 20 },
          { header: 'End Time', key: 'endTime', width: 20 },
          { header: 'Is Video', key: 'isVideo', width: 10 },
          { header: 'Discount Amount', key: 'discountAmount', width: 15 },
          { header: 'Notes', key: 'notes', width: 30 },
          { header: 'Consultant Fee', key: 'consultantFee', width: 15 },
          { header: 'Created At', key: 'createdAt', width: 20 },
          { header: 'Updated At', key: 'updatedAt', width: 20 },
        ];

        bookings.forEach((booking: any) => {
          const customerUser = booking.customer?.user || {};
          const consultantUser = booking.consultant?.user || {};

          const customerUserName = booking.customerUserName || customerUser.email || 'N/A';
          const consultantUserName = booking.consultantUserName || consultantUser.email || 'N/A';

          let customerName = booking.customerName;
          if (!customerName || customerName.trim() === '') {
            customerName = `${customerUser.first_name || ''} ${customerUser.last_name || ''}`.trim() || 'N/A';
          }

          let consultantName = booking.consultantName;
          if (!consultantName || consultantName.trim() === '') {
            consultantName = `${consultantUser.first_name || ''} ${consultantUser.last_name || ''}`.trim() || 'N/A';
          }

          let industryName = booking.industryName;
          if (!industryName || industryName.trim() === '') {
            industryName = booking.consultant?.industryName || 'N/A';
          }

          worksheet.addRow({
            bookingId: booking.bookingId || 'N/A',
            incrementId: booking.incrementId || 'N/A',
            status: booking.status || 'N/A',
            customerUserName: customerUserName,
            consultantUserName: consultantUserName,
            customerName: customerName,
            consultantName: consultantName,
            industryName: industryName || 'N/A',
            platformFee: booking.platformFee != null ? booking.platformFee.toString() : '0',
            vat: booking.vat != null ? booking.vat.toString() : '0',
            grandTotal: booking.grandTotal != null ? booking.grandTotal.toString() : '0',
            totalPaid: booking.totalPaid != null ? booking.totalPaid.toString() : '0',
            totalRefunded: booking.totalRefunded != null ? booking.totalRefunded.toString() : '0',
            startTime: booking.startTime ? new Date(booking.startTime).toISOString().split('T')[0] : 'N/A',
            endTime: booking.endTime ? new Date(booking.endTime).toISOString().split('T')[0] : 'N/A',
            isVideo: booking.isVideo !== undefined ? (booking.isVideo ? 'Yes' : 'No') : 'N/A',
            discountAmount: booking.discountAmount != null ? booking.discountAmount.toString() : '0',
            notes: booking.notes || 'N/A',
            consultantFee: booking.consultantFee != null ? booking.consultantFee.toString() : '0',
            createdAt: booking.createdAt ? new Date(booking.createdAt).toISOString().split('T')[0] : 'N/A',
            updatedAt: booking.updatedAt ? new Date(booking.updatedAt).toISOString().split('T')[0] : 'N/A',
          });
        });

        worksheet.getRow(1).font = { bold: true };

        worksheet.columns.forEach((column: any) => {
          let maxLength = 10;
          column.eachCell({ includeEmpty: true }, (cell: any) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
              maxLength = columnLength;
            }
          });
          column.width = maxLength < 30 ? maxLength : 30;
        });

        const buffer = await workbook.xlsx.writeBuffer();

        return h
          .response(buffer)
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .header('Content-Disposition', `attachment; filename="customer_${consulteeIdNum}_bookings.xlsx"`);
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
          })
          .code(500);
      }
    },
  },
  {
    path: '/block/{customerId}',
    method: 'PUT',
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: Joi.object().unknown(),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const { customerId } = request.params;

      try {
        const customer = await Customer.findByPk(customerId);
        if (!customer) {
          return h
            .response({
              isError: true,
              message: request.i18n.customer_not_found,
            })
            .code(404);
        }

        if (customer.isBlocked) {
          return h
            .response({
              isError: true,
              message: 'Customer is already blocked',
            })
            .code(400);
        }
        await Customer.update({ isBlocked: true }, { where: { customerId } });
        return h.response({ isError: false, message: 'Customer blocked successfully' }).code(200);
      } catch (error: any) {
        console.error('Error blocking customer:', error);
        return h.response({ isError: true, message: 'Failed to block customer' }).code(500);
      }
    },
  },
  {
    path: '/getAllBookingsBy',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let {
          page = 1,
          pageSize = 10,
          sortBy = 'createdAt',
          sortOrder = 'DESC',
          search,
          status,
          consultantId,
        } = request.query as {
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
          search?: string;
          status?: string;
          consultantId?: number;
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const validSortByFields = ['bookingId', 'incrementId', 'status', 'startTime', 'endTime', 'customerUserName', 'consultantUserName', 'industryName', 'createdAt'];

        if (!validSortByFields.includes(sortBy)) {
          sortBy = 'bookingId';
        }

        const where: any = {};

        if (consultantId) {
          where.consultantId = consultantId;
        }

        if (!status) {
          where.status = {
            [Op.notIn]: ['pending', 'reported'],
          };
        } else {
          where.status = status;
        }

        if (search) {
          const searchTerm = search.trim();
          where[Op.or] = [
            { incrementId: { [Op.iLike]: `%${searchTerm}%` } },
            { customerUserName: { [Op.iLike]: `%${searchTerm}%` } },
            { consultantUserName: { [Op.iLike]: `%${searchTerm}%` } },
            { customerName: { [Op.iLike]: `%${searchTerm}%` } },
            { consultantName: { [Op.iLike]: `%${searchTerm}%` } },
            {
              '$customer.user.first_name$': {
                [Op.iLike]: `%${searchTerm}%`,
              },
            },
            {
              '$customer.user.last_name$': {
                [Op.iLike]: `%${searchTerm}%`,
              },
            },
            {
              '$consultant.user.first_name$': {
                [Op.iLike]: `%${searchTerm}%`,
              },
            },
            {
              '$consultant.user.last_name$': {
                [Op.iLike]: `%${searchTerm}%`,
              },
            },
          ];
        }

        const includes = [
          {
            model: Customer,
            as: 'customer',
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['first_name', 'last_name', 'email', 'phone_number'],
              },
            ],
          },
          {
            model: Consultant,
            as: 'consultant',
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['first_name', 'last_name', 'email', 'phone_number'],
              },
            ],
          },
          {
            model: BookingStatusHistory,
            as: 'bookingStatusHistories',
            separate: true,
            order: [['created_at', 'DESC']],
          },
          {
            model: BookingReportAttachment,
            as: 'bookingReportAttachments',
            separate: true,
            required: false,
          },
        ];

        const { rows: bookings, count } = await Booking.findAndCountAll({
          where,
          offset,
          limit,
          distinct: true,
          order: [[sortBy, sortOrder]],
          include: includes as any,
          subQuery: false,
        });

        return h.response({
          results: bookings,
          total: count,
          page,
          pageSize,
          totalPages: Math.ceil(count / pageSize),
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching bookings:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching bookings.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
    options: {
      description: 'Get list of bookings with optional filtering, pagination, sorting, and search',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string()
            .valid('bookingId', 'incrementId', 'status', 'startTime', 'endTime', 'customerUserName', 'consultantUserName', 'industryName', 'createdAt')
            .default('createdAt'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
          search: Joi.string().optional().allow(null, ''),
          status: Joi.string().optional().allow(null, ''),
          consultantId: Joi.number().integer().optional().allow(null, ''),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
    path: '/getTodayBookings',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const todayEnd = new Date();
        todayEnd.setHours(23, 59, 59, 999);

        const {
          page = 1,
          pageSize = 10,
          sortBy = 'bookingId',
          sortOrder = 'ASC',
        } = request.query as {
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const validSortByFields = ['bookingId', 'incrementId', 'status', 'startTime', 'endTime', 'customerUserName', 'consultantUserName', 'industryName'];

        const sortField = validSortByFields.includes(sortBy) ? sortBy : 'bookingId';

        const include: any = [
          {
            model: Customer,
            as: 'customer',
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['first_name', 'last_name', 'email', 'phone_number'],
              },
            ],
          },
          {
            model: Consultant,
            as: 'consultant',
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['first_name', 'last_name', 'email', 'phone_number'],
              },
            ],
          },
          {
            model: BookingStatusHistory,
            as: 'bookingStatusHistories',
            separate: true,
            order: [['created_at', 'DESC']],
          },
        ];

        const where = { startTime: { [Op.between]: [todayStart, todayEnd] }, status: { [Op.notIn]: ['pending', 'reported'] } };

        let { rows: bookings, count }: any = await Booking.findAndCountAll({ where, offset, limit, order: [[sortField, sortOrder]], include });

        if (!bookings.length) {
          bookings = [
            {
              bookingId: 82,
              incrementId: '1737023839467',
              status: 'completed',
              customerUserName: 'tst10@tst.com',
              customerUserId: 76,
              consultantUserId: 57,
              consultantUserName: 'ns5@tst.com',
              customerName: 'Asfand Balouch',
              consultantName: 'Hamdan Khan',
              industryName: 'Technology',
              customerId: 24,
              consultantId: 11,
              platformFee: '200',
              vat: '315',
              grandTotal: '2415',
              totalPaid: '2415',
              totalRefunded: '0',
              startTime: '2025-01-16T05:00:00.000Z',
              endTime: '2025-01-16T06:00:00.000Z',
              isVideo: true,
              isRescheduled: false,
              discountAmount: '100',
              notes: null,
              consultantFee: '2000',
              isSessionStarted: false,
              createdAt: '2025-01-16T10:37:20.129Z',
              updatedAt: '2025-01-16T10:38:00.901Z',
              customer: {
                customerId: 24,
                accountType: 'Personal',
                userId: 76,
                image:
                  'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/consultee%2FdisplayImages%2F1735881254549_604620.jpeg?alt=media&token=3ae60420-6cbc-4088-931b-9cccc37b3d72',
                dob: '2001-01-03T00:00:00.000Z',
                country: null,
                firebaseKey: 'sdf',
                isFirstBookingDiscountApplied: true,
                isBlocked: false,
                createdAt: '2025-01-16T10:35:53.961Z',
                updatedAt: '2025-01-16T10:37:20.137Z',
                user: {
                  first_name: 'Asfand',
                  last_name: 'Balouch',
                  email: null,
                  phone_number: null,
                },
              },
              consultant: {
                consultantId: 11,
                gender: 'Male',
                dateOfBirth: '1998-01-14T00:00:00.000Z',
                industryName: 'Technology',
                country: 'Pakistan',
                image:
                  'https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/consultants%2FdisplayImages%2F1736835886860_881205.jpeg?alt=media&token=b2185080-0cd6-4422-b14e-63905412806f',
                profession: null,
                description: 'I am seasoned senior Software Engineer',
                education: null,
                userId: 57,
                consultationFee: '2000',
                slotDuration: 60,
                firebaseKey: null,
                startTime: '04:00',
                endTime: '18:00',
                breakStartTime: '13:00',
                breakEndTime: '14:00',
                workingDays: 'Monday,Tuesday,Wednesday,Thursday,Friday',
                bankAccountName: 'Alfalah',
                accountTitle: 'Hamdan',
                accountNumber: '689494484',
                headLine: null,
                platformFee: '10',
                walletAmount: '6000',
                status: true,
                createdAt: '2025-01-14T06:28:00.952Z',
                updatedAt: '2025-01-22T10:37:02.273Z',
                user: {
                  first_name: 'Hamdan',
                  last_name: 'Khan',
                  email: null,
                  phone_number: null,
                },
              },
              bookingReportAttachments: [],
              bookingStatusHistories: [
                {
                  bookingStatusHistoryId: 176,
                  bookingId: 82,
                  comment: 'Payment added',
                  status: 'confirmed',
                  createdAt: '2025-01-16T10:37:22.381Z',
                  updatedAt: '2025-01-16T10:37:22.381Z',
                },
                {
                  bookingStatusHistoryId: 175,
                  bookingId: 82,
                  comment: 'Booking is created by consultee with discount',
                  status: 'pending',
                  createdAt: '2025-01-16T10:37:20.141Z',
                  updatedAt: '2025-01-16T10:37:20.141Z',
                },
              ],
            },
          ];
        }

        return h.response({
          results: bookings,
          total: count,
          page,
          pageSize,
          totalPages: Math.ceil(count / pageSize),
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching today’s bookings:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching today’s bookings.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
    options: {
      description: 'Get list of today’s bookings with pagination and sorting',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('bookingId', 'incrementId', 'status', 'startTime', 'endTime', 'customerUserName', 'consultantUserName', 'industryName').default('bookingId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
    method: 'GET',
    path: '/bookings/download/xls',
    options: {
      description: 'Download all bookings as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const bookings: any = await Booking.findAll({
          include: [
            {
              model: Customer,
              as: 'customer',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email', 'phone_number'],
                },
              ],
            },
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email', 'phone_number'],
                },
              ],
            },
            {
              model: BookingStatusHistory,
              as: 'bookingStatusHistories',
            },
          ],
          order: [['bookingId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Bookings');

        worksheet.columns = [
          { header: 'Booking ID', key: 'bookingId', width: 15 },
          { header: 'Increment ID', key: 'incrementId', width: 20 },
          { header: 'Status', key: 'status', width: 15 },
          { header: 'Customer Username', key: 'customerUserName', width: 25 },
          { header: 'Consultant Username', key: 'consultantUserName', width: 25 },
          { header: 'Customer Name', key: 'customerName', width: 20 },
          { header: 'Consultant Name', key: 'consultantName', width: 20 },
          { header: 'Industry Name', key: 'industryName', width: 20 },
          { header: 'Platform Fee', key: 'platformFee', width: 15 },
          { header: 'VAT', key: 'vat', width: 10 },
          { header: 'Grand Total', key: 'grandTotal', width: 15 },
          { header: 'Total Paid', key: 'totalPaid', width: 15 },
          { header: 'Total Refunded', key: 'totalRefunded', width: 15 },
          { header: 'Start Time', key: 'startTime', width: 20 },
          { header: 'End Time', key: 'endTime', width: 20 },
          { header: 'Is Video', key: 'isVideo', width: 10 },
          { header: 'Discount Amount', key: 'discountAmount', width: 15 },
          { header: 'Notes', key: 'notes', width: 30 },
          { header: 'Consultant Fee', key: 'consultantFee', width: 15 },
          { header: 'Created At', key: 'createdAt', width: 20 },
          { header: 'Updated At', key: 'updatedAt', width: 20 },
          { header: 'Last Status Change', key: 'lastStatusChange', width: 25 },
        ];

        bookings.forEach((booking: any) => {
          const customerUser = booking.customer?.user || {};
          const consultantUser = booking.consultant?.user || {};

          const customerUserName = booking.customerUserName || customerUser.email || 'N/A';
          const consultantUserName = booking.consultantUserName || consultantUser.email || 'N/A';

          let customerName = booking.customerName;
          if (!customerName || customerName.trim() === '') {
            customerName = `${customerUser.first_name || ''} ${customerUser.last_name || ''}`.trim() || 'N/A';
          }

          let consultantName = booking.consultantName;
          if (!consultantName || consultantName.trim() === '') {
            consultantName = `${consultantUser.first_name || ''} ${consultantUser.last_name || ''}`.trim() || 'N/A';
          }

          const lastStatusHistory = booking.bookingStatusHistories?.[0];
          const lastStatusChange = lastStatusHistory ? `${lastStatusHistory.status} (${new Date(lastStatusHistory.createdAt).toLocaleString()})` : 'N/A';

          worksheet.addRow({
            bookingId: booking.bookingId || 'N/A',
            incrementId: booking.incrementId || 'N/A',
            status: booking.status || 'N/A',
            customerUserName: customerUserName,
            consultantUserName: consultantUserName,
            customerName: customerName,
            consultantName: consultantName,
            industryName: booking.industryName || 'N/A',
            platformFee: booking.platformFee != null ? booking.platformFee.toString() : '0',
            vat: booking.vat != null ? booking.vat.toString() : '0',
            grandTotal: booking.grandTotal != null ? booking.grandTotal.toString() : '0',
            totalPaid: booking.totalPaid != null ? booking.totalPaid.toString() : '0',
            totalRefunded: booking.totalRefunded != null ? booking.totalRefunded.toString() : '0',
            startTime: booking.startTime ? new Date(booking.startTime).toLocaleString() : 'N/A',
            endTime: booking.endTime ? new Date(booking.endTime).toLocaleString() : 'N/A',
            isVideo: booking.isVideo !== undefined ? (booking.isVideo ? 'Yes' : 'No') : 'N/A',
            discountAmount: booking.discountAmount != null ? booking.discountAmount.toString() : '0',
            notes: booking.notes || 'N/A',
            consultantFee: booking.consultantFee != null ? booking.consultantFee.toString() : '0',
            createdAt: booking.createdAt ? new Date(booking.createdAt).toLocaleString() : 'N/A',
            updatedAt: booking.updatedAt ? new Date(booking.updatedAt).toLocaleString() : 'N/A',
            lastStatusChange: lastStatusChange,
          });
        });

        worksheet.getRow(1).font = { bold: true };
        worksheet.getRow(1).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFE0E0E0' },
        };

        worksheet.columns.forEach((column: any) => {
          let maxLength = 10;
          column.eachCell({ includeEmpty: true }, (cell: any) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
              maxLength = columnLength;
            }
          });
          column.width = maxLength < 30 ? maxLength : 30;
        });

        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();

        return h
          .response(buffer)
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .header('Content-Disposition', 'attachment; filename="all_bookings.xlsx"');
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? error.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/withdrawrequests',
    options: {
      description: 'Get list of Withdraw Requests with optional filtering, pagination, sorting, search, and aggregation',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('withdrawRequestId', 'amount', 'status').default('withdrawRequestId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
          status: Joi.string().valid('pending', 'approved', 'rejected').optional(),
          consultantId: Joi.number().integer().optional(),
          search: Joi.string().optional().allow(null, ''),
          period: Joi.string().valid('daily', 'weekly', 'monthly').optional(),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const {
          page = 1,
          pageSize = 20,
          sortBy = 'withdrawRequestId',
          sortOrder = 'DESC',
          status,
          consultantId,
          search,
          period,
        } = request.query as {
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
          status?: string;
          consultantId?: number;
          search?: string;
          period?: string;
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const where: any = {};

        if (status) {
          where.status = status;
        }
        if (consultantId) {
          where.consultant_id = consultantId;
        }

        let searchTerm = '';
        if (search) {
          searchTerm = search.trim();
        }

        const totalAmountQuery = await WithdrawRequest.sum('amount', {
          where,
        });
        const { rows: withdrawRequests, count } = await WithdrawRequest.findAndCountAll({
          include: [
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email'],
                },
              ],
            },
          ],
          where: {
            ...where,
            [Op.or]: [
              { comment: { [Op.iLike]: `%${searchTerm}%` } },
              Sequelize.literal(`"consultant->user"."first_name" ILIKE '%${searchTerm}%'`),
              Sequelize.literal(`"consultant->user"."last_name" ILIKE '%${searchTerm}%'`),
              Sequelize.literal(`"consultant->user"."email" ILIKE '%${searchTerm}%'`),
            ],
          },
          order: [['createdAt', 'DESC']],
          offset,
          limit,
          distinct: true,
        });

        return h.response({
          results: withdrawRequests,
          total: count,
          page,
          pageSize,
          totalPages: Math.ceil(count / pageSize),
          totalAmount: totalAmountQuery || 0,
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching withdraw requests:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching withdraw requests.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'PATCH',
    path: '/withdrawrequests/{id}',
    options: {
      description: 'Update the status and screenShot of a withdraw request',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        params: Joi.object({
          id: Joi.number().integer().required(),
        }),
        payload: Joi.object({
          status: Joi.string().valid('pending', 'approved', 'rejected').optional(),
          screenShot: Joi.string().uri().optional().allow(null, ''),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
          404: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const { id } = request.params as { id: number };
      const { status, screenShot }: any = request.payload as {
        status?: string;
        screenShot?: string | null;
      };
      try {
        const withdrawRequest: any = await WithdrawRequest.findOne({
          where: { withdrawRequestId: id },
          include: [
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email'],
                },
              ],
            },
          ],
        });

        if (!withdrawRequest) {
          return h
            .response({
              message: 'Withdraw request not found.',
              isError: true,
              statusCode: 404,
            })
            .code(404);
        }

        if (typeof status !== 'undefined') {
          withdrawRequest.status = status;
        }

        if (typeof screenShot !== 'undefined') {
          withdrawRequest.screenShot = screenShot as any;
        }

        await withdrawRequest.save();

        pushNotificationService.notifyConsultant({
          consultantId: withdrawRequest.consultantId,
          title: 'Withdrawal Processed 💰',
          body: `Your withdraw request of SAR ${withdrawRequest.amount} has been successfully processed and the amount has been transferred to your bank account.`,
          titleAr: 'تمت معالجة السحب 💰',
          bodyAr: `تم معالجة طلب السحب الخاص بك بمبلغ  ${withdrawRequest.amount} بنجاح وتم تحويل المبلغ إلى حسابك البنكي`,
        });

        return h.response({
          result: withdrawRequest,
          isError: false,
          message: 'Withdraw request updated successfully.',
        });
      } catch (err: any) {
        console.error('Error updating withdraw request:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while updating the withdraw request.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/withdrawrequests/download/xls',
    options: {
      description: 'Download all withdraw requests as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          status: Joi.string().valid('pending', 'approved', 'rejected').optional(),
          consultantId: Joi.number().integer().optional(),
          search: Joi.string().optional().allow(null, ''),
        }).optional(),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { status, consultantId, search } = request.query as {
          status?: string;
          consultantId?: number;
          search?: string;
        };

        const where: any = {};

        if (status) {
          where.status = status;
        }

        if (consultantId) {
          where.consultantId = consultantId;
        }

        if (search && search.trim() !== '') {
          const searchTerm = search.trim();
          where[Op.or] = [
            { comment: { [Op.iLike]: `%${searchTerm}%` } },
            Sequelize.literal(`"consultant->user"."first_name" ILIKE '%${searchTerm}%'`),
            Sequelize.literal(`"consultant->user"."last_name" ILIKE '%${searchTerm}%'`),
            Sequelize.literal(`"consultant->user"."email" ILIKE '%${searchTerm}%'`),
          ];
        }

        const withdrawRequests: any = await WithdrawRequest.findAll({
          where,
          include: [
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email'],
                },
              ],
            },
          ],
          order: [['withdrawRequestId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('WithdrawRequests');

        worksheet.columns = [
          { header: 'Withdraw Request ID', key: 'withdrawRequestId', width: 20 },
          { header: 'Consultant ID', key: 'consultantId', width: 15 },
          { header: 'Consultant Name', key: 'consultantName', width: 25 },
          { header: 'Consultant Email', key: 'consultantEmail', width: 30 },
          { header: 'Amount', key: 'amount', width: 15 },
          { header: 'Status', key: 'status', width: 15 },
          { header: 'Comment', key: 'comment', width: 30 },
          { header: 'Image URL', key: 'imageUrl', width: 30 },
        ];

        withdrawRequests.forEach((wr: any) => {
          const consultantUser = JSON.parse(JSON.stringify(wr.consultant?.user)) || wr.consultant?.user || {};
          const consultantName = `${consultantUser.first_name || ''} ${consultantUser.last_name || ''}`.trim();
          worksheet.addRow({
            withdrawRequestId: wr.withdrawRequestId,
            consultantId: wr.consultantId,
            consultantName: consultantName || 'N/A',
            consultantEmail: consultantUser.email || 'N/A',
            amount: wr.amount?.toString() || '0',
            status: wr.status,
            comment: wr.comment || '',
            imageUrl: wr.screenShot || '',
          });
        });

        worksheet.getRow(1).font = { bold: true };
        worksheet.columns.forEach((column: any) => {
          let maxLength = 10;
          column.eachCell({ includeEmpty: true }, (cell: any) => {
            const columnLength = cell.value ? cell.value.toString().length : 10;
            if (columnLength > maxLength) {
              maxLength = columnLength;
            }
          });
          column.width = maxLength < 30 ? maxLength : 30;
        });

        const buffer = await workbook.xlsx.writeBuffer();

        return h
          .response(buffer)
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .header('Content-Disposition', 'attachment; filename="withdraw_requests.xlsx"');
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? error.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/bookingpayments',
    options: {
      description: 'Get all Bookings with attached BookingPayments and total SAR for confirmed and completed bookings',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          search: Joi.string().optional().allow(null, ''),
          dateFrom: Joi.date().allow(null, '').optional(),
          dateTo: Joi.date().allow(null, '').optional(),
          sortBy: Joi.string().optional().description('Field to sort by'),
          sortOrder: Joi.string().valid('ASC', 'DESC').optional().default('DESC'),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
          200: Joi.object({
            results: Joi.array().items(Joi.object()).required(),
            total: Joi.number().required(),
            totalSAR: Joi.number().required(),
            page: Joi.number().required(),
            pageSize: Joi.number().required(),
            totalPages: Joi.number().required(),
            isError: Joi.boolean().required(),
          }),
          400: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let {
          page = 1,
          pageSize = 20,
          search,
          dateFrom,
          dateTo,
          sortBy = 'startTime',
          sortOrder = 'DESC',
        } = request.query as {
          page?: number;
          pageSize?: number;
          search?: string;
          dateFrom?: string;
          dateTo?: string;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';
        };

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const whereClause: any = {
          status: {
            [Op.in]: ['completed', 'confirmed'],
          },
        };

        if (dateFrom || dateTo) {
          whereClause.created_at = {};
          if (dateFrom) {
            const from = new Date(dateFrom);
            whereClause.created_at[Op.gte] = from;
          }
          if (dateTo) {
            const to = new Date(dateTo);
            to.setDate(to.getDate() + 1);
            to.setHours(23, 59, 59, 999);
            whereClause.created_at[Op.lte] = to;
          }
          sortOrder = 'ASC';
        }

        if (search) {
          const trimmed = search.trim();
          whereClause[Op.or] = [
            { incrementId: { [Op.iLike]: `%${trimmed}%` } },
            { consultantName: { [Op.iLike]: `%${trimmed}%` } },
            { customerName: { [Op.iLike]: `%${trimmed}%` } },
          ];
        }

        const validSortFields = ['bookingId', 'incrementId', 'startTime', 'status', 'grandTotal'];
        const finalSortBy = validSortFields.includes(sortBy || '') ? sortBy : 'bookingId';

        const { rows: bookings, count } = await Booking.findAndCountAll({
          where: whereClause,
          include: [
            {
              model: BookingPayment,
              as: 'payments',
              required: false,
            },
          ],
          offset,
          limit,
          distinct: true,
          order: [[finalSortBy as any, sortOrder]],
        });

        const totalSARResult = await Booking.sum('grandTotal', {
          where: whereClause,
        });

        const totalSAR = parseFloat(totalSARResult as unknown as string) || 0;

        return h.response({
          results: bookings,
          total: count,
          totalSAR,
          page,
          pageSize,
          totalPages: Math.ceil(count / pageSize),
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching bookings with payments:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching bookings with payments.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/bookingpayments/download/xls',
    options: {
      description: 'Download list of bookings with payments as XLS file',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const bookings = await Booking.findAll({
          where: { status: { [Op.in]: ['confirmed', 'completed'] } },
          include: [
            {
              model: BookingPayment,
              as: 'payments',
              required: false,
              attributes: ['paymentType', 'amount', 'status', 'transactionId'],
            },
          ],
          order: [['bookingId', 'ASC']],
        });

        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Bookings');

        worksheet.columns = [
          { header: 'Booking ID', key: 'bookingId', width: 15 },
          { header: 'Customer Name', key: 'customerName', width: 20 },
          { header: 'Consultant Name', key: 'consultantName', width: 20 },
          { header: 'Booking Date', key: 'bookingDate', width: 20 },
          { header: 'Start Time', key: 'startTime', width: 20 },
          { header: 'End Time', key: 'endTime', width: 20 },
          { header: 'Total Amount', key: 'grandTotal', width: 15 },
          { header: 'Payment Type', key: 'paymentType', width: 20 },
          { header: 'Payment Amount', key: 'paymentAmount', width: 20 },
          { header: 'Payment Status', key: 'paymentStatus', width: 15 },
          { header: 'Transaction ID', key: 'transactionId', width: 25 },
        ];

        bookings.forEach((booking: any) => {
          booking.payments.forEach((payment: any) => {
            worksheet.addRow({
              bookingId: booking.bookingId,
              customerName: booking.customerName,
              consultantName: booking.consultantName,
              bookingDate: booking.createdAt.toISOString().split('T')[0], // Adjust as necessary
              startTime: booking.startTime,
              endTime: booking.endTime,
              grandTotal: booking.grandTotal,
              paymentType: payment.paymentType,
              paymentAmount: payment.amount,
              paymentStatus: payment.status,
              transactionId: payment.transactionId,
            });
          });
        });

        const buffer = await workbook.xlsx.writeBuffer();

        return h
          .response(buffer)
          .type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
          .header('Content-Disposition', 'attachment; filename="bookings_with_payments.xlsx"');
      } catch (error: any) {
        console.error('Error generating XLS file:', error);
        return h
          .response({
            isError: true,
            message: 'Failed to generate XLS file.',
          })
          .code(500);
      }
    },
  },

  {
    method: 'GET',
    path: '/withdrawrequests/approved',
    options: {
      description: 'Fetch all approved withdraw requests with optional search, pagination, and sorting',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          search: Joi.string().optional().allow(''),
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('withdrawRequestId', 'amount', 'status', 'createdAt').default('withdrawRequestId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
          dateFrom: Joi.date().optional(),
          dateTo: Joi.date().optional(),
        }),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { search, page = 1, pageSize = 20, sortBy = 'createdAt', sortOrder = 'DESC', dateFrom, dateTo } = request.query;

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const searchCondition = search
          ? {
              [Op.or]: [
                { '$consultant.user.first_name$': { [Op.iLike]: `%${search}%` } },
                { '$consultant.user.last_name$': { [Op.iLike]: `%${search}%` } },
                { '$consultant.user.email$': { [Op.iLike]: `%${search}%` } },
              ],
            }
          : {};

        const whereCondition = {
          status: 'approved',
          ...searchCondition,
        };

        const { rows: withdrawRequests, count } = await WithdrawRequest.findAndCountAll({
          where: whereCondition,
          include: [
            {
              model: Consultant,
              as: 'consultant',
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['first_name', 'last_name', 'email'],
                },
              ],
            },
          ],
          order: [[sortBy, sortOrder]],
          offset,
          limit,
          distinct: true,
        });

        if (withdrawRequests.length === 0) {
          return h
            .response({
              message: 'No matching approved withdraw requests found.',
              isError: false,
              results: [],
            })
            .code(200);
        }

        return h
          .response({
            results: withdrawRequests,
            total: count,
            page,
            pageSize,
            totalPages: Math.ceil(count / pageSize),
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        console.error('Error fetching approved withdraw requests:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching approved withdraw requests.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },

  {
    path: '/top-industries',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const topIndustries = await Booking.findAll({
          attributes: ['industry_name', [Sequelize.fn('COUNT', Sequelize.col('industry_name')), 'count']],
          where: {
            [Op.and]: [{ industryName: { [Op.ne]: '' } }],
          },
          group: ['industry_name'],
          order: [['count', 'DESC']],
          limit: 10,
          raw: true,
        });

        const industries = topIndustries.map(({ industry_name, count }: any) => ({
          industry_name: industry_name.trim(),
          count: parseInt(count, 10) || 0,
        }));

        return h
          .response({
            data: { industries },
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors.map((x) => x.message).join(', ')}`;
        }
        console.error('Error fetching top industries:', err);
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
      description: 'Get Top Industries',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              industries: Joi.array()
                .items(
                  Joi.object({
                    industry_name: Joi.string().min(1).required(),
                    count: Joi.number().required(),
                  }),
                )
                .required(),
            }).required(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.object().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/consultationrequests',
    options: {
      description: 'Get list of Consultation Requests with pagination, filtering, search, and sorting',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('requestId', 'startDate', 'endDate', 'status', 'createdAt', 'customerName').default('requestId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('ASC'),
          status: Joi.string().valid('pending', 'approved', 'rejected').optional(),
          customerId: Joi.number().integer().optional(),
          search: Joi.string().optional().allow(null, ''),
          period: Joi.string().valid('daily', 'weekly', 'monthly').optional(),
        }),
        failAction: async (request, h, err) => {
          console.error('Validation error:', err);
          return h
            .response({
              message: 'Invalid request parameters.',
              isError: true,
              statusCode: 400,
              validation: err,
            })
            .code(400)
            .takeover();
        },
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          400: Joi.object({
            message: Joi.string(),
            isError: Joi.boolean(),
            statusCode: Joi.number(),
            validation: Joi.any(),
          }),
          500: Joi.object({
            isError: Joi.boolean(),
            message: Joi.string(),
            errorDetails: Joi.string().optional(),
          }),
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { page = 1, pageSize = 20, sortBy = 'requestId', sortOrder = 'ASC', status, customerId, search, period } = request.query;

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const where: any = {};

        if (status) {
          where.status = status;
        }

        if (customerId) {
          where.customerId = customerId;
        }

        if (search && search.trim() !== '') {
          const searchTerm = `%${search.trim()}%`;
          where.description = { [Op.iLike]: searchTerm };
        }

        if (period) {
          const currentDate = new Date();
          let startDate: Date;

          switch (period) {
            case 'daily':
              startDate = new Date(currentDate.setHours(0, 0, 0, 0));
              break;
            case 'weekly':
              const day = currentDate.getDay();
              const diff = currentDate.getDate() - day + (day === 0 ? -6 : 1);
              startDate = new Date(currentDate.setDate(diff));
              startDate.setHours(0, 0, 0, 0);
              break;
            case 'monthly':
              startDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
              break;
            default:
              startDate = new Date(0); // Epoch
          }

          where.createdAt = { [Op.gte]: startDate };
        }

        let order: any = [];

        if (sortBy === 'customerName') {
          order = [
            [{ model: Customer, as: 'customer', include: [{ model: User, as: 'user' }] }, { model: User, as: 'user' }, 'firstName', sortOrder],
            [{ model: Customer, as: 'customer', include: [{ model: User, as: 'user' }] }, { model: User, as: 'user' }, 'lastName', sortOrder],
          ];
        } else if (['requestId', 'startDate', 'endDate', 'status', 'createdAt'].includes(sortBy)) {
          order = [[sortBy, sortOrder]];
        } else {
          order = [['requestId', 'ASC']];
        }

        const { rows, count } = await ConsultationRequest.findAndCountAll({
          where,
          include: [
            {
              model: Customer,
              as: 'customer',
              attributes: ['customerId'],
              include: [
                {
                  model: User,
                  as: 'user',
                  attributes: ['userId', 'firstName', 'lastName', 'email', 'phoneNumber'],
                },
              ],
            },
            {
              model: ConsultationConsultantRequirement,
              as: 'consultantRequirements',
              include: [
                {
                  model: Service,
                  as: 'industry',
                },
                {
                  model: Service,
                  as: 'service',
                },
              ],
            },
          ],
          order,
          offset,
          limit,
          distinct: true,
        });

        // Mapping the results
        const results = rows.map((request: any) => ({
          request_id: request.requestId,
          description: request.description,
          start_date: request.startDate,
          end_date: request.endDate,
          status: request.status,
          created_at: request.createdAt,
          consultantRequirements: request.consultantRequirements,
          customer:
            request.customer && request.customer.user
              ? {
                  customer_id: request.customer.customerId,
                  name: `${request.customer.user.firstName} ${request.customer.user.lastName}`,
                  email: request.customer.user.email,
                  phone: request.customer.user.phoneNumber,
                }
              : null,
        }));

        const totalPages = Math.ceil(count / pageSize);

        return h
          .response({
            results,
            total: count,
            page,
            pageSize,
            totalPages,
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        console.error('Error fetching consultation requests:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching consultation requests.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },
  {
    method: 'GET',
    path: '/system-configurations',
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin', 'consultant', 'customer'] }],
      },
      description: 'Retrieve one or all system configurations',
      validate: {
        query: Joi.object({
          plain: Joi.boolean().optional().default(false),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
          return h
            .response({
              message: 'Invalid request parameters.',
              isError: true,
              statusCode: 400,
              validation: err,
            })
            .code(400)
            .takeover();
        },
      },
    },
    handler: async (request, h) => {
      try {
        const { plain } = request.query as { plain?: boolean };

        const configurations = await SystemConfiguration.findAll();

        if (plain) {
          // Convert to plain format
          const plainConfig = configurations.reduce(
            (acc, config) => {
              acc[config.configKey] = isNaN(config.value as any) ? config.value : Number(config.value);
              return acc;
            },
            {} as Record<string, any>,
          );

          return h.response(plainConfig).code(200);
        }

        return h.response(configurations).code(200);
      } catch (err) {
        console.error('Error fetching system configurations:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching system configurations.',
          })
          .code(500);
      }
    },
  },
  {
    method: 'PATCH',
    path: '/system-configurations/{configId}',
    options: {
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      description: 'Update a system configuration by ID',
      // auth: { strategy: 'jwt' } // If you have authentication
      validate: {
        params: Joi.object({
          configId: Joi.number().required(),
        }),
        payload: Joi.object({
          configKey: Joi.string().optional(),
          value: Joi.string().optional().allow('', null),
        }),
        failAction: async (request, h, err) => {
          console.error('Validation error:', err);
          return h
            .response({
              message: 'Invalid request parameters.',
              isError: true,
              statusCode: 400,
              validation: err,
            })
            .code(400)
            .takeover();
        },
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
    handler: async (request, h) => {
      try {
        const { configId } = request.params as { configId: number };
        const { configKey, value } = request.payload as { configKey?: string; value?: string };

        // Find the existing record
        const config = await SystemConfiguration.findOne({ where: { configId } });
        if (!config) {
          return h
            .response({
              isError: true,
              message: `No system configuration found with configId=${configId}.`,
            })
            .code(404);
        }

        // Update fields if they are provided in the payload
        if (configKey !== undefined) {
          config.configKey = configKey;
        }
        if (value !== undefined) {
          config.value = value;
        }

        // Save changes
        await config.save();

        return h.response(config).code(200);
      } catch (err) {
        console.error('Error updating system configuration:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while updating the system configuration.',
          })
          .code(500);
      }
    },
  },
  {
    path: '/dashboard/summary',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        // Fetch the total count of consultees
        const [totalConsultee, totalConsultant, pendingConsultants, totalRevenue, totalVat, totalPlatformFee, totalDiscount] = await Promise.all([
          Customer.count(),
          Consultant.count(),
          Consultant.count({ where: { approvalStatus: 'pending' } }),
          Booking.sum('grandTotal'),
          Booking.sum('vat'),
          Booking.sum('platformFee'),
          Booking.sum('discountAmount'),
        ]);

        return h
          .response({
            message: 'Dashboard summary retrieved successfully',
            data: {
              totalConsultee,
              totalConsultant,
              pendingConsultants,
              totalRevenue,
              totalVat,
              totalPlatformFee,
              totalDiscount,
            },
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        const errorDetails = err.errors?.map((e: any) => e.message).join(', ') || err.message || 'Unknown error';
        console.error('Error fetching dashboard summary:', errorDetails);

        return h
          .response({
            isError: true,
            message: 'Failed to fetch summary',
            details: process.env.ENVIRONMENT === 'development' ? errorDetails : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get Dashboard Summary',
      tags: ['api', 'dashboard'],
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string().required(),
            isError: Joi.bool().required(),
            data: Joi.object({
              totalConsultee: Joi.number().required(),
              totalConsultant: Joi.number().required(),
              pendingConsultants: Joi.number().required(),
              totalRevenue: Joi.number().required(),
              totalVat: Joi.number().required(),
              totalPlatformFee: Joi.number().required(),
              totalDiscount: Joi.number().required(),
            }),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            isError: Joi.bool().required(),
            details: Joi.any().optional(),
          }),
        },
      },
    },
  },
  {
    path: '/consultants/top-industry',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const totalConsultants = await Consultant.count();
        const industries = await Consultant.findAll({
          attributes: [
            ['industry_name', 'industryName'],
            [Sequelize.fn('COUNT', Sequelize.col('industry_name')), 'count'],
          ],
          group: ['industry_name'],
          order: [[Sequelize.literal('count'), 'DESC']],
          raw: true,
        });
        const industriesWithPercentage = industries.map((industry: any) => ({
          industryName: industry.industryName,
          percentage: ((industry.count / totalConsultants) * 100).toFixed(2),
        }));

        return h
          .response({
            message: 'Consultants by Industry retrieved successfully',
            data: industriesWithPercentage,
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        const errorDetails = err.errors?.map((e: any) => e.message).join(', ') || err.message || 'Unknown error';
        console.error('Error fetching Consultants by Industry:', errorDetails);

        return h
          .response({
            isError: true,
            message: 'Failed to Consultants by Industry',
            details: process.env.ENVIRONMENT === 'development' ? errorDetails : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get Dashboard Summary',
      tags: ['api', 'dashboard'],
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
  },
  {
    path: '/financial/revenue',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const where: any = {};

        const { startDate, endDate } = request.query;

        let start = startDate ? moment(startDate, 'YYYY-MM-DD') : moment().startOf('year');
        let end = endDate ? moment(endDate, 'YYYY-MM-DD') : moment();

        // Validate dates
        if (!start.isValid() || !end.isValid()) {
          return h
            .response({
              isError: true,
              message: 'Invalid startDate or endDate format. Use YYYY-MM-DD.',
              details: {},
            })
            .code(400);
        }

        if (start.isAfter(end)) {
          return h
            .response({
              isError: true,
              message: 'startDate cannot be after endDate',
              details: {},
            })
            .code(400);
        }
        start.startOf('day');
        end.endOf('day');

        where.start_time = { [Op.gte]: start.toDate(), [Op.lte]: end.toDate() };

        const revenueData = await Booking.findAll({
          attributes: [
            [Sequelize.fn('TO_CHAR', Sequelize.col('start_time'), 'YYYY-MM'), 'month'],
            [Sequelize.fn('SUM', Sequelize.col('grand_total')), 'totalRevenue'],
          ],
          group: [Sequelize.fn('TO_CHAR', Sequelize.col('start_time'), 'YYYY-MM')],
          where,
          order: [[Sequelize.fn('TO_CHAR', Sequelize.col('start_time'), 'YYYY-MM'), 'ASC']],
        });

        const revenueMap: { [key: string]: number } = {};
        revenueData.forEach((item) => {
          revenueMap[item.get('month') as string] = parseFloat(item.get('totalRevenue') as string) || 0;
        });

        const months = [];
        const current = start.clone();
        while (current.isSameOrBefore(end, 'month')) {
          months.push(current.format('YYYY-MM'));
          current.add(1, 'month');
        }

        const monthlyRevenue = months.map((month) => ({
          month,
          totalRevenue: revenueMap[month] || 0,
        }));

        const [totalRevenue, totalVat, totalPlatformFee, totalDiscount] = await Promise.all([
          Booking.sum('grandTotal', { where }),
          Booking.sum('vat', { where }),
          Booking.sum('platformFee', { where }),
          Booking.sum('discountAmount', { where }),
        ]);

        return h
          .response({
            message: 'Revenue by month retrieved successfully',
            data: {
              monthlyRevenue,
              totalRevenue: totalRevenue || 0,
              totalVat: totalVat || 0,
              totalPlatformFee: totalPlatformFee || 0,
              totalDiscount: totalDiscount || 0,
            },
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        const errorDetails = err.errors?.map((e: any) => e.message).join(', ') || err.message;
        console.error('Error fetching revenue data:', errorDetails);

        return h
          .response({
            isError: true,
            message: 'Failed to fetch Revenue by month',
            details: process.env.ENVIRONMENT === 'development' ? errorDetails : {},
          })
          .code(500);
      }
    },
    options: {
      description: 'Get Revenue by Month',
      tags: ['api', 'financial', 'revenue'],
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        query: Joi.object({
          startDate: Joi.string()
            .pattern(/^\d{4}-\d{2}-\d{2}$/)
            .optional()
            .description('Date should be in YYYY-MM-DD format'),
          endDate: Joi.string()
            .pattern(/^\d{4}-\d{2}-\d{2}$/)
            .optional()
            .description('Date should be in YYYY-MM-DD format'),
        }),
      },
      response: {
        status: {
          200: Joi.object().unknown(),
          400: Joi.object({
            message: Joi.string().required(),
            isError: Joi.bool().required(),
            details: Joi.any().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            isError: Joi.bool().required(),
            details: Joi.any().optional(),
          }),
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/ratings',
    options: {
      description: 'Get list of Ratings with optional filtering, pagination, sorting, and search',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] },
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          sortBy: Joi.string().valid('ratingId', 'rating', 'createdAt', 'updatedAt').default('ratingId'),
          sortOrder: Joi.string().valid('ASC', 'DESC').default('DESC'),
          consultantId: Joi.number().integer().optional(),
          customerId: Joi.number().integer().optional(),
          bookingId: Joi.number().integer().optional(),
          minRating: Joi.number().integer().min(1).max(5).optional(),
          maxRating: Joi.number().integer().min(1).max(5).optional(),
          search: Joi.string().optional().allow(null, ''),
          dateFrom: Joi.date().optional(),
          dateTo: Joi.date().optional(),
        }).label('RatingsQuery'),
        failAction: async (request, h, err) => {
          console.error('Validation error in /ratings:', err);
          return h
            .response({
              message: 'Invalid request parameters.',
              isError: true,
              statusCode: 400,
              validation: err,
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
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        let {
          page = 1,
          pageSize = 20,
          sortBy = 'createdAt',
          sortOrder = 'DESC',
          consultantId,
          customerId,
          bookingId,
          minRating,
          maxRating,

          search,
          dateFrom,
          dateTo,
        } = request.query as {
          page?: number;
          pageSize?: number;
          sortBy?: string;
          sortOrder?: 'ASC' | 'DESC';

          consultantId?: number;
          customerId?: number;
          bookingId?: number;
          minRating?: number;
          maxRating?: number;

          search?: string;
          dateFrom?: string;
          dateTo?: string;
        };

        // Pagination calculations
        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        // WHERE conditions for the Rating model
        const where: any = {};

        if (consultantId) {
          where.consultantId = consultantId;
        }
        if (customerId) {
          where.customerId = customerId;
        }
        if (bookingId) {
          where.bookingId = bookingId;
        }
        if (minRating) {
          where.rating = { [Op.gte]: minRating };
        }
        if (maxRating) {
          if (where.rating) {
            where.rating[Op.lte] = maxRating;
          } else {
            where.rating = { [Op.lte]: maxRating };
          }
        }

        if (dateFrom || dateTo) {
          where.createdAt = {};
          if (dateFrom) {
            where.createdAt[Op.gte] = new Date(dateFrom);
          }
          if (dateTo) {
            const end = new Date(dateTo);
            end.setDate(end.getDate() + 1);
            end.setHours(23, 59, 59, 999);
            where.createdAt[Op.lte] = end;
          }
          sortOrder = 'ASC';
        }

        if (search && search.trim()) {
          const trimmedSearch = search.trim();

          where[Op.or] = [
            { comment: { [Op.iLike]: `%${trimmedSearch}%` } },
            { '$consultant.user.first_name$': { [Op.iLike]: `%${trimmedSearch}%` } },
            { '$consultant.user.last_name$': { [Op.iLike]: `%${trimmedSearch}%` } },
            { '$customer.user.first_name$': { [Op.iLike]: `%${trimmedSearch}%` } },
            { '$customer.user.last_name$': { [Op.iLike]: `%${trimmedSearch}%` } },
          ];
        }

        const validSortFields = ['ratingId', 'rating', 'createdAt', 'updatedAt'];
        const orderField = validSortFields.includes(sortBy) ? sortBy : 'ratingId';

        const include = [
          { model: Consultant, as: 'consultant', include: [{ model: User, as: 'user', attributes: ['first_name', 'last_name', 'email'] }] },
          { model: Customer, as: 'customer', include: [{ model: User, as: 'user', attributes: ['first_name', 'last_name', 'email'] }] },
          { model: Booking, as: 'booking', attributes: ['bookingId', 'incrementId', 'status', 'startTime', 'endTime'] },
        ];

        const { rows, count } = await Rating.findAndCountAll({
          where,
          include: include as any,
          offset,
          limit,
          distinct: true,
          order: [[orderField, sortOrder]],
        });

        const results = rows.map((ratingInstance) => ratingInstance.get({ plain: true }));
        const totalPages = Math.ceil(count / pageSize);

        return h.response({
          results,
          total: count,
          page,
          pageSize,
          totalPages,
          isError: false,
        });
      } catch (err: any) {
        console.error('Error fetching ratings:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching ratings.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },

  {
    path: '/contactMessages',
    method: 'GET',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { page = 1, pageSize = 10 } = request.query as { page: number; pageSize: number };
        const offset = (page - 1) * pageSize;

        const { count, rows } = await ContactMessage.findAndCountAll({
          limit: pageSize,
          offset,
          include: [
            { model: Customer, as: 'customer', include: [{ model: User, as: 'user' }] },
            { model: Consultant, as: 'consultant', include: [{ model: User, as: 'user' }] },
          ],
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
  // make resolve booking
  {
    method: 'POST',
    path: '/resolve-booking/{bookingId}',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { bookingId } = request.params as { bookingId: number };
        const { resolution } = request.payload as { resolution: string };
        // resolution: "",

        const escrow = await Escrow.findOne({ where: { bookingId } });
        if (!escrow) {
          return h.response({ message: request.i18n.booking_not_found, isError: true }).code(404);
        }

        escrow.reported = false;
        await escrow.save();
        BookingStatusHistory.create({
          bookingId,
          status: 'resolved',
          comment: resolution,
        });

        const booking = await Booking.findOne({ where: { bookingId } });
        if (!booking) {
          return h.response({ message: request.i18n.booking_not_found, isError: true }).code(404);
        }
        booking.status = 'resolved';
        await booking.save();

        return h.response({ message: 'Booking resolved successfully', isError: false }).code(200);
      } catch (err: any) {
        console.error('Error resolving booking:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
    options: {
      description: 'Resolve booking',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: Joi.object({
          bookingId: Joi.number().integer().required(),
        }),
        payload: Joi.object({
          resolution: Joi.string().required(),
        }),
      },
    },
  },

  {
    method: 'POST',
    path: '/refund-booking/{bookingId}',
    options: {
      description: 'Refund booking',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['admin'] }],
      },
      validate: {
        params: Joi.object({
          bookingId: Joi.number().integer().required(),
        }),
        payload: Joi.object({
          amount: Joi.number().required(),
          reason: Joi.string().required(),
        }),
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { bookingId } = request.params as { bookingId: number };
        const { amount, reason } = request.payload as { amount: number; reason: string };
        const escrow = await Escrow.findOne({ where: { bookingId } });

        if (!escrow) {
          return h.response({ message: request.i18n.booking_not_found, isError: true }).code(404);
        }

        const booking = await Booking.findOne({ where: { bookingId } });
        if (!booking) {
          return h.response({ message: request.i18n.booking_not_found, isError: true }).code(404);
        }

        //      const bookingPayment = await BookingPayment.findOne({
        //        where: {
        //          bookingId: request.params.bookingId,
        //          paymentType: 'payment',
        //        }
        //      })

        //      if (!bookingPayment) {
        //        return h.response({ isError: true, message: 'Booking is not yet paid' }).code(404);
        //      }
        //
        //      //const transactionId = "ac200184-3f79-4393-b902-37e8b7517f9c";
        //
        //      const transactionId = bookingPayment.transactionId
        //
        //      try {
        //        const moyasarResponse: any = await refundPayment(transactionId);
        //
        //        const refundData = {
        //          bookingId: booking.bookingId,
        //          transactionId: transactionId,
        //          status: moyasarResponse.status,
        //          paymentMethod: `Moyassar`,
        //          amount: moyasarResponse.amount,
        //          currency: moyasarResponse.currency,
        //          sourceType: moyasarResponse.source.type,
        //          customerId: booking.customerId,
        //          sourceCompany: moyasarResponse.source.company,
        //          sourceName: moyasarResponse.source.name,
        //          paymentType: 'refund',
        //        };
        //
        //        await BookingPayment.create(refundData);
        //
        //      } catch (error: any) {
        //        return h.response({
        //          isError: true,
        //          message: error.message,
        //        }).code(400);
        //      }

        await BookingStatusHistory.create({
          bookingId,
          status: 'refunded',
          comment: `Refund of ${amount} created by reason ${reason}`,
        });

        booking.status = 'refunded';
        await booking.save();

        return h.response({ message: 'Refund created successfully', isError: false }).code(200);
      } catch (err: any) {
        console.error('Error refunding booking:', err);
        return h.response({ message: err.message, isError: true }).code(500);
      }
    },
  },

  {
    method: 'GET',
    path: '/data-deletion-requests',
    options: {
      description: 'Get all data deletion requests with pagination and optional filtering',
      auth: {
        strategies: ['jwt'],
        access: { scope: ['admin'] }, // Restrict to admin users
      },
      validate: {
        query: Joi.object({
          page: Joi.number().integer().min(1).default(1),
          pageSize: Joi.number().integer().min(1).max(100).default(20),
          search: Joi.string().optional().allow(null, '').description('Search by email or phone number'),
          dateFrom: Joi.date().allow(null, '').optional().description('Filter by creation date start'),
          dateTo: Joi.date().allow(null, '').optional().description('Filter by creation date end'),
          sortBy: Joi.string().valid('id', 'fullName', 'email', 'createdAt').optional().default('createdAt').description('Field to sort by'),
          sortOrder: Joi.string().valid('ASC', 'DESC').optional().default('DESC'),
        }),
        failAction: async (request, h, err: any) => {
          console.error('Validation error:', err);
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
          401: Joi.object().unknown(),
          500: Joi.object().unknown(),
        },
      },
    },
    handler: async (request, h) => {
      try {
        let { page = 1, pageSize = 20, search, dateFrom, dateTo, sortBy = 'createdAt', sortOrder = 'DESC' } = request.query;

        const offset = (page - 1) * pageSize;
        const limit = pageSize;

        const whereClause: any = {};

        // Filter by creation date range
        if (dateFrom || dateTo) {
          whereClause.created_at = {};
          if (dateFrom) {
            const from = new Date(dateFrom);
            whereClause.created_at[Op.gte] = from;
          }
          if (dateTo) {
            const to = new Date(dateTo);
            to.setHours(23, 59, 59, 999); // Include the full day
            whereClause.created_at[Op.lte] = to;
          }
        }

        // Search by email OR phone number
        if (search) {
          const trimmed = search.trim();
          whereClause[Op.or] = [{ email: { [Op.iLike]: `%${trimmed}%` } }, { phoneNumber: { [Op.iLike]: `%${trimmed}%` } }];
        }

        // Validate sortable fields
        const validSortFields = ['id', 'fullName', 'email', 'createdAt'];
        const finalSortBy = validSortFields.includes(sortBy) ? sortBy : 'createdAt';

        // Fetch data deletion requests with pagination
        const { rows: requests, count } = await DataDeletionRequest.findAndCountAll({
          where: whereClause,
          offset,
          limit,
          order: [[finalSortBy, sortOrder]],
        });

        return h
          .response({
            results: requests,
            total: count,
            page,
            pageSize,
            totalPages: Math.ceil(count / pageSize),
            isError: false,
          })
          .code(200);
      } catch (err: any) {
        console.error('Error fetching data deletion requests:', err);
        return h
          .response({
            isError: true,
            message: 'An error occurred while fetching data deletion requests.',
            errorDetails: process.env.ENVIRONMENT === 'development' ? err.message : undefined,
          })
          .code(500);
      }
    },
  },
];
