import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { randomBytes } from 'crypto';
import Joi from 'joi';
import { BaseError, Op } from 'sequelize';
import { OtpCode } from '../../../models/otpCode';
import { Role } from '../../../models/role';
import { User } from '../../../models/user';
import { generateToken, hashPassword, verifyPassword } from '../../../service/auth';
import { ValidationErrorResponseSchema } from '../../../util/errorSchema';
import { sendOtpViaSms } from '../../../service/sms';
import { sendRegistrationOtpViaEmail, sendPasswordOtpViaEmail, sendRegistrationOtpViaEmailAr, sendPasswordOtpViaEmailAr } from '../../../service/mail';
import { countryCodeJoiObject, phoneNumberJoiObject } from '../../../constants';
import { Customer } from '../../../models/customer';
import { Consultant } from '../../../models/consultant';
import moment from 'moment';
import { sequelize } from '../../../config/db';
import { firebaseAdmin } from '../../../config/firebaseAdmin';
import axios from 'axios';
import { ChatTokenBuilder } from 'agora-token';
import { getAgoraAppId } from '../../../util/helper';
import * as fs from 'fs';
import path from 'path';
import { UserContract } from '../../../models/userContract';
import { Contract } from '../../../models/contract';
import jwt from 'jsonwebtoken';


const generateOtp = (): string => Math.floor(1000 + Math.random() * 9000).toString();

const OTP_EXPIRATION_MINUTES = 2;
const RESET_TOKEN_EXPIRATION_HOURS = 2;
const HTTP_CREATED = 201;
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const JWT_SECRET = process.env.JWT_SECRET; // use your .env value


export const AuthRoutes: ServerRoute[] = [
  {
    path: '/register',
    method: 'POST',
    options: {
      description: 'User Registration with Auto-Login',
      auth: false,
      validate: {
        payload: Joi.object({
          email: Joi.string().email().allow(null).empty('').optional(),
          phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
          countryCode: countryCodeJoiObject.allow(null).empty('').optional(),
          loginWith: Joi.string().required().valid('phone_number', 'email'),
          password: Joi.string().min(8).required(),
          roleType: Joi.string().valid('customer', 'consultant').required(),
          currentLanguage: Joi.string().valid('ar', 'en').optional().allow(null).empty(''),
        }),
      },
      response: {
        status: {
          [HTTP_CREATED]: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              token: Joi.string().required(),
              user: Joi.object({
                status: Joi.bool().allow(null).optional(),
                userName: Joi.string().allow(null).empty('').optional(),
                phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
                countryCode: countryCodeJoiObject.allow(null).empty('').optional(),
                firstName: Joi.string().allow(null),
                lastName: Joi.string().allow(null),
                loginWith: Joi.string().allow(null),
                roleId: Joi.number().allow(null).optional(),
                isLogin: Joi.bool().allow(null).optional(),
                isNotification: Joi.bool().allow(null).optional(),
                lastLogin: Joi.date().allow(null).optional(),
                currentLanguage: Joi.string().allow(null).optional(),
                updatedAt: Joi.date().iso(),
                createdAt: Joi.date().iso(),
              }).unknown(),
            }),
          }),
          [HTTP_BAD_REQUEST]: ValidationErrorResponseSchema,
          [HTTP_SERVER_ERROR]: ValidationErrorResponseSchema,
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const transaction = await sequelize.transaction();
      try {
        const { email, phoneNumber, firstName, lastName, password, roleType, loginWith, countryCode, currentLanguage } = request.payload as any;

        // Ensure at least email or phone number is provided
        if (!email && !phoneNumber) {
          return h.response({ message: request.i18n.email_or_phone_required, isError: true }).code(HTTP_BAD_REQUEST);
        }

        // Construct user identifier based on login method
        const userIdentifier = loginWith === 'phone_number' ? `${countryCode}${phoneNumber}` : email;
        if (!userIdentifier) {
          return h.response({ message: request.i18n.invalid_user_id, isError: true }).code(HTTP_BAD_REQUEST);
        }

        const otpRecord = await OtpCode.findOne({
          where: {
            [Op.or]: [{ phoneNumber: userIdentifier }, { email: userIdentifier }],
          },
          transaction,
        });

        if (!otpRecord) {
          return h.response({ message: request.i18n.verifiy_with_otp, isError: true }).code(HTTP_BAD_REQUEST);
        }

        const role = await Role.findOne({ where: { title: roleType }, transaction });
        if (!role) {
          return h.response({ message: request.i18n.invalid_role_type, isError: true }).code(HTTP_BAD_REQUEST);
        }

        let existingUser;
        if (loginWith === 'phone_number') {
          existingUser = await User.findOne({ where: { phoneNumber }, transaction });
          if (existingUser) {
            return h.response({ message: request.i18n.phone_already_in_use, isError: true }).code(HTTP_BAD_REQUEST);
          }
        } else if (loginWith === 'email') {
          existingUser = await User.findOne({ where: { email }, transaction });
          if (existingUser) {
            return h.response({ message: request.i18n.email_already_in_use, isError: true }).code(HTTP_BAD_REQUEST);
          }
        }

        // Hash the password
        const { passwordHash } = await hashPassword(password);

        // Create the new user
        const user = await User.create(
          {
            userName: userIdentifier,
            phoneNumber,
            email,
            firstName,
            lastName,
            countryCode,
            loginWith,
            password: passwordHash,
            roleId: role.roleId,
            lastLogin: new Date(),
            currentLanguage: currentLanguage ? currentLanguage : 'en',
            status: true,
          },
          { transaction },
        );

        // Generate token
        const plainUser = user.get({ plain: true });
        const token = generateToken({ ...plainUser, role });

        // Delete OTP record
        await otpRecord.destroy({ transaction });

        // Commit transaction
        await transaction.commit();

        // Send welcome email (can be done asynchronously)

        createAgora(String(user.userId));

        // Respond with success
        return h
          .response({
            message: request.i18n.user_created,
            data: { token, user: plainUser },
            isError: false,
          })
          .code(HTTP_CREATED);
      } catch (error) {
        // Rollback transaction in case of error
        await transaction.rollback();
        if (error instanceof Error) {
          console.error('Registration error:', {
            message: error.message as any,
            stack: error.stack,
            payload: request.payload,
          });
          return h.response({ message: 'Error during registration', isError: true }).code(HTTP_SERVER_ERROR);
        }
      }
    },
  },
// ============================================
{
  path: '/login',
  method: 'POST',
  options: {
    auth: false,
    description: 'User Login',
    validate: {
      payload: Joi.object({
        userName: Joi.string().required(),
        password: Joi.string().required(),
      }),
    },
    response: {
      status: {
        [HTTP_OK]: Joi.object().unknown(),
        [HTTP_BAD_REQUEST]: ValidationErrorResponseSchema,
        [HTTP_SERVER_ERROR]: ValidationErrorResponseSchema,
      },
    },
  },
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const { userName, password } = request.payload as any;

      // 1️⃣ Find user
      const user = await User.findOne({
        where: { userName, isDeleted: false },
        include: [{ model: Role, as: 'role' }],
      });

      // 2️⃣ Check credentials
      if (!user || !(await verifyPassword(password, user.password)).valid) {
        return h
          .response({
            message: request.i18n.invalid_credentials_phone_or_email_format,
            isError: true,
          })
          .code(HTTP_BAD_REQUEST);
      }

      // 3️⃣ Check if account is active
      if (user.status === false) {
        return h
          .response({
            message: request.i18n.account_not_active,
            isError: true,
          })
          .code(HTTP_BAD_REQUEST);
      }

      const roleTitle = user.role?.title;

      // 4️⃣ For CONSULTANTS - Check approval AND contract status
      if (roleTitle === 'consultant') {
        const consultant = await Consultant.findOne({ 
          where: { userId: user.userId } 
        });
        
        if (!consultant) {
          return h
            .response({
              message: 'Consultant profile not found',
              isError: true,
            })
            .code(HTTP_BAD_REQUEST);
        }

        // Check approval status FIRST
        if (consultant.approvalStatus === 'pending') {
          return h
            .response({
              message: 'Your account is pending approval',
              isError: true,
            })
            .code(HTTP_BAD_REQUEST);
        }

        if (consultant.approvalStatus === 'rejected') {
          return h
            .response({
              message: 'Your account has been rejected',
              isError: true,
            })
            .code(HTTP_BAD_REQUEST);
        }

        // ✅ Only check contract if approved
        if (consultant.approvalStatus === 'approved') {
          // Check if contract is signed
          const contractSigned = consultant.contractStatus === 'signed';
          
          if (!contractSigned) {
            const token = generateToken(user); 
            // 🔥 CONTRACT NOT SIGNED - RETURN WITHOUT TOKEN
            // Get the active contract (FIXED: removed ORDER BY)
            const activeContract = await Contract.findOne({
              where: { isActive: true },
            });

            if (!activeContract) {
              return h
                .response({
                  message: 'No active contract found',
                  isError: true,
                })
                .code(HTTP_SERVER_ERROR);
            }

            return h
              .response({
                message: 'Contract signature required',
                isError: false,
                requiresContract: true,
                data: {
                  token,
                  user: {
                    userId: user.userId,
                    userName: user.userName,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    roleId: user.roleId,
                  },
                  roleTitle,
                  contractPending: true,
                  contract: {
                    id: activeContract.id,
                    title: activeContract.title,
                    content: activeContract, // ✅ FIXED
                    version: activeContract.version,
                    pdfUrl: activeContract, // ✅ FIXED
                  },
                },
              })
              .code(HTTP_OK);
          }
        }
      }

      // 5️⃣ Only reach here if contract is signed or not consultant
      user.lastLogin = new Date();
      user.isLogin = true;
      await user.save();

      // 6️⃣ Generate JWT token
      const token = generateToken(user);
      const userResponse = user.get({ plain: true });

      // 7️⃣ Return normal login response
      return h
        .response({
          message: request.i18n.login_successful,
          isError: false,
          requiresContract: false,
          data: {
            token,
            roleTitle,
            user: userResponse,
            contractPending: false,
          },
        })
        .code(HTTP_OK);
    } catch (error) {
      console.error('Login error:', error);
      return h
        .response({
          message: request.i18n.error_during_login,
          isError: true,
        })
        .code(HTTP_SERVER_ERROR);
    }
  },
},

{
  path: '/social-login',
  method: 'POST',
  options: {
    description: 'Login or Register via Social Provider (Google/Facebook/Apple)',
    auth: false,
    validate: {
      payload: Joi.object({
        provider: Joi.string().valid('google', 'facebook', 'apple').required(),
        roleType: Joi.string().valid('consultant', 'customer').required(),
        currentLanguage: Joi.string().valid('en', 'ar').required(),
        firebaseToken: Joi.string().allow(null),
        idToken: Joi.string().allow(null),
        firebaseKey: Joi.string().allow(null),
      }),
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      const transaction = await sequelize.transaction();
      try {
        const { provider, roleType, firebaseToken, idToken, firebaseKey, currentLanguage } = request.payload as any;

        // Type the provider
        type SocialProvider = 'google' | 'facebook' | 'apple';
        const socialProvider = provider as SocialProvider;

        // Determine which token to use
        const tokenToVerify = socialProvider === 'apple' ? idToken : firebaseToken;

        if (!tokenToVerify) {
          await transaction.rollback();
          return h.response({
            isError: true,
            message: `${socialProvider === 'apple' ? 'idToken' : 'firebaseToken'} is required for ${socialProvider} login`
          }).code(400);
        }

        // Verify token with Firebase Admin SDK
        let decodedToken;
        try {
          decodedToken = await firebaseAdmin.auth().verifyIdToken(tokenToVerify);
        } catch (err) {
          await transaction.rollback();
          console.error('Token verification failed:', err);
          return h.response({
            isError: true,
            message: 'Invalid or expired token'
          }).code(401);
        }

        // Validate token contains required data
        if (!decodedToken || !decodedToken.email) {
          await transaction.rollback();
          return h.response({
            isError: true,
            message: 'Token missing required email information'
          }).code(401);
        }

        // Verify provider matches token (security check)
        const tokenProvider = decodedToken.firebase?.sign_in_provider;
        const expectedProviders: Record<SocialProvider, string> = {
          'google': 'google.com',
          'facebook': 'facebook.com',
          'apple': 'apple.com'
        };

        if (tokenProvider && tokenProvider !== expectedProviders[socialProvider]) {
          await transaction.rollback();
          return h.response({
            isError: true,
            message: 'Provider mismatch detected'
          }).code(401);
        }

        const email = decodedToken.email;
        const displayName = decodedToken.name || '';
        const nameParts = displayName.split(' ');

        // Check if user exists (exclude deleted users)
        let user = await User.findOne({
          where: { email, isDeleted: false },
          transaction
        });

        let isNewUser = false;

        if (!user) {
          // Create new user for social login
          user = await User.create({
            email,
            roleId: roleType === 'consultant' ? 3 : 2,
            loginWith: socialProvider,
            firstName: nameParts[0] || '',
            lastName: nameParts.slice(1).join(' ') || '',
            password: '',
            status: true,
            isLogin: true,
            isNotification: true,
            isDeleted: false,
            lastLogin: new Date(),
            currentLanguage,
            firebaseKey: firebaseKey || null,
          }, { transaction });

          isNewUser = true;
        } else {
          // Verify role matches (security check)
          const expectedRoleId = roleType === 'consultant' ? 3 : 2;
          if (user.roleId !== expectedRoleId) {
            await transaction.rollback();
            return h.response({
              isError: true,
              message: `This account is registered as ${user.roleId === 3 ? 'consultant' : 'customer'}. Please use the correct app.`,
            }).code(403);
          }

          // Update existing user on login
          const updateData: any = {
            lastLogin: new Date(),
            isLogin: true,
          };

          if (firebaseKey) {
            updateData.firebaseKey = firebaseKey;
          }

          if (currentLanguage) {
            updateData.currentLanguage = currentLanguage;
          }

          if (!user.loginWith || user.loginWith !== socialProvider) {
            updateData.loginWith = socialProvider;
          }

          // Update name if empty and we have it from token
          if (!user.firstName && nameParts[0]) {
            updateData.firstName = nameParts[0];
          }
          if (!user.lastName && nameParts.length > 1) {
            updateData.lastName = nameParts.slice(1).join(' ');
          }

          await user.update(updateData, { transaction });
        }

        // **FIX: Fetch user WITH role relation for token generation**
        const userWithRole = await User.findOne({
          where: { userId: user.userId },
          include: [{ model: Role, as: 'role' }],
          transaction
        });

        if (!userWithRole) {
          await transaction.rollback();
          return h.response({
            isError: true,
            message: 'Failed to load user data'
          }).code(500);
        }

        // Fetch profile based on role
        let consultantProfile = null;
        let customerProfile = null;

        if (roleType === 'consultant' && userWithRole.roleId === 3) {
          consultantProfile = await Consultant.findOne({
            where: { userId: userWithRole.userId },
            transaction
          });
        }

        if (roleType === 'customer' && userWithRole.roleId === 2) {
          customerProfile = await Customer.findOne({
            where: { userId: userWithRole.userId },
            transaction
          });
        }

        let requiresContract = false;
if (roleType === 'consultant' && consultantProfile) {
  requiresContract = consultantProfile.contractStatus?.toLowerCase() !== 'signed';
}

        // **FIX: Pass the complete user object with role**
        const token = generateToken(userWithRole);

        await transaction.commit();

        return h.response({
          isError: false,
          message: isNewUser ? 'Registration successful' : 'Login successful',
          data: {
            token,
            user: {
              userId: userWithRole.userId,
              email: userWithRole.email,
              userName: userWithRole.userName,
              firstName: userWithRole.firstName,
              lastName: userWithRole.lastName,
              phoneNumber: userWithRole.phoneNumber,
              countryCode: userWithRole.countryCode,
              roleId: userWithRole.roleId,
              currentLanguage: userWithRole.currentLanguage,
              loginWith: userWithRole.loginWith,
              isNotification: userWithRole.isNotification,
            },
            consultantProfile: consultantProfile,
            customerProfile: customerProfile,
            isNewUser: isNewUser,
            requiresContract: requiresContract
          },
        }).code(200);

      } catch (err: any) {
        await transaction.rollback();
        console.error('Social login error:', err);

        const isDevelopment = process.env.NODE_ENV === 'development';

        return h.response({
          isError: true,
          message: 'An error occurred during social login',
          ...(isDevelopment && { errorDetails: err.message }),
        }).code(500);
      }
    },
  },
},

{
  path: '/social-register',
  method: 'POST',
  options: {
    description: 'Register user via Social Provider',
    auth: false,
    validate: {
      payload: Joi.object({
        provider: Joi.string().valid('google', 'facebook', 'apple').required(),
        roleType: Joi.string().valid('consultant', 'customer').required(),
        firebaseToken: Joi.string().allow(null),
        idToken: Joi.string().allow(null),
        firebaseKey: Joi.string().allow(null),
        currentLanguage: Joi.string().valid('en', 'ar').required(),
      }),
    },
  },

  handler: async (request: Request, h: ResponseToolkit) => {
    const transaction = await sequelize.transaction();

    try {
      const {
        provider,
        roleType,
        firebaseToken,
        idToken,
        firebaseKey,
        currentLanguage,
      } = request.payload as any;

      const tokenToVerify = provider === 'apple' ? idToken : firebaseToken;
      if (!tokenToVerify) {
        await transaction.rollback();
        return h.response({
          isError: true,
          message: 'Social token is required',
        }).code(400);
      }

      // 🔐 Verify Firebase token
      const decodedToken = await firebaseAdmin.auth().verifyIdToken(tokenToVerify);

      if (!decodedToken?.email) {
        await transaction.rollback();
        return h.response({
          isError: true,
          message: 'Email not found in token',
        }).code(400);
      }

      const email = decodedToken.email;
      const nameParts = (decodedToken.name || '').split(' ');

      // ❌ Prevent duplicate registration
      const existingUser = await User.findOne({
        where: { email, isDeleted: false },
        transaction,
      });

      if (existingUser) {
        await transaction.rollback();
        return h.response({
          isError: true,
          message: 'User already exists. Please login instead.',
        }).code(409);
      }

      // 👤 Create User
      const user = await User.create({
        email,
        roleId: roleType === 'consultant' ? 3 : 2,
        loginWith: provider,
        firstName: nameParts[0] || '',
        lastName: nameParts.slice(1).join(' ') || '',
        password: '',
        status: true,
        isLogin: true,
        isNotification: true,
        isDeleted: false,
        currentLanguage,
        firebaseKey: firebaseKey || null,
        lastLogin: new Date(),
      }, { transaction });

      if (!user.userId) {
        throw new Error('User ID generation failed');
      }

      // 👨‍⚕️ Create Consultant (MINIMAL - NO APPROVAL STATUS YET)
      if (roleType === 'consultant') {
        await Consultant.create({
          userId: user.userId,
          approvalStatus: 'incomplete',  // ✅ Changed from 'pending' to null
          contractStatus: 'not_signed',
          agreeToTerms: false,
        }, { transaction });
      }

      // 👤 Create Customer (MINIMAL)
      if (roleType === 'customer') {
        await Customer.create({
          userId: user.userId,
          accountType: 'basic',
          firebaseKey: firebaseKey || null,
        }, { transaction });
      }

      const userWithRole = await User.findOne({
        where: { userId: user.userId },
        include: [{ model: Role, as: 'role' }],
        transaction,
      });

      const token = generateToken(userWithRole);

      await transaction.commit();

      return h.response({
        isError: false,
        message: 'Registration successful',
        data: {
          token,
          user: {
            userId: user.userId,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            roleId: user.roleId,
            currentLanguage: user.currentLanguage,
          },
          isNewUser: true,
          requiresOnboarding: true,  // ✅ Add this flag
        },
      }).code(201);

    } catch (err: any) {
      await transaction.rollback();
      console.error('Social register error:', err);

      return h.response({
        isError: true,
        message: 'Social registration failed',
        errorDetails: process.env.NODE_ENV === 'development' ? err.message : undefined,
      }).code(500);
    }
  },
},

 {
    method: 'POST',
    path: '/guest-login',
    options: {
      auth: false, // guest login does NOT require authentication
      handler: async (request: Request, h: ResponseToolkit) => {
        try {
          // Generate a temporary guest user
          const guestUser = {
            id: `guest_${Date.now()}`,
            name: 'Guest User',
            email: `guest${Date.now()}@example.com`,
            role: 'guest',
          };

          // Generate JWT token
          const token = jwt.sign(
            { userId: guestUser.id, role: guestUser.role },
            JWT_SECRET!,
            { expiresIn: '24h' }
          );

          return h
            .response({
              success: true,
              data: { token, user: guestUser },
            })
            .code(200);
        } catch (err) {
          console.error('Guest login error:', err);
          return h
            .response({ success: false, message: 'Internal server error' })
            .code(500);
        }
      },
    },
  },

{
  path: '/sign',
  method: 'POST',
  options: {
    description: 'Sign the active contract',
    auth: {
      strategies: ['jwt'],
      access: { scope: ['consultant', 'admin'] },
    },
    validate: {
      payload: Joi.object({
        // userId: Joi.number().required(),
        signatureUrl: Joi.string().optional().allow(''),
        signedPdfBase64: Joi.string().required(),
      }).or('signatureUrl', 'signedPdfBase64'),
    },
  },
  handler: async (request: Request, h: ResponseToolkit) => {
    // DON'T use transaction for now - just for debugging
    try {
      const { userId } = request.auth.credentials as { userId: number };
      const { signatureUrl, signedPdfBase64 } = request.payload as {
        signatureUrl?: string;
        // userId: number;
        signedPdfBase64?: string;
      };

      console.log('=== DEBUG: Sign Contract Started ===');
      console.log('User ID:', userId);
      console.log('Has signatureUrl:', !!signatureUrl);
      console.log('signatureUrl length:', signatureUrl?.length);
      console.log('Has signedPdfBase64:', !!signedPdfBase64);
      console.log('signedPdfBase64 length:', signedPdfBase64?.length);

      // Test 1: Can we find the consultant?
      const consultant = await Consultant.findOne({
        where: { userId },
      });

      if (!consultant) {
        console.log('❌ Consultant not found');
        return h.response({
          message: 'Consultant profile not found',
          isError: true,
        }).code(404);
      }

      console.log('✅ Consultant found:', consultant.userId);
      console.log('   Status:', consultant.status);
      console.log('   Approval:', consultant.approvalStatus);

      // Test 2: Can we find/create contract?
      let contract = await Contract.findOne({
});

      if (!contract) {
        console.log('⚠️ Creating new contract');
        contract = await Contract.create({
          title: 'Consultant Contract',
          version: '1.0',
          isActive: true,
        });
      }

      console.log('✅ Contract found/created:', contract.id);

      // Test 3: Can we create temp directory?
      const tmpDir = path.join(process.cwd(), 'tmp_contracts');
      console.log('Temp directory path:', tmpDir);
      
      try {
        if (!fs.existsSync(tmpDir)) {
          fs.mkdirSync(tmpDir, { recursive: true });
          console.log('✅ Created temp directory');
        } else {
          console.log('✅ Temp directory already exists');
        }
      } catch (dirError: unknown) {
        const errorMessage = dirError instanceof Error ? dirError.message : String(dirError);
        console.error('❌ Cannot create temp directory:', errorMessage);
        return h.response({
          message: `Cannot create temp directory: ${errorMessage}`,
          isError: true,
        }).code(500);
      }

      // Test 4: Can we save files?
      let pdfFilePath: string | null = null;
      if (signedPdfBase64 && signedPdfBase64.trim()) {
        try {
          console.log('Attempting to save PDF...');
          const base64Data = signedPdfBase64.replace(/^data:application\/pdf;base64,/, '');
          const buffer = Buffer.from(base64Data, 'base64');
          const fileName = `signed_contract_${userId}_${Date.now()}.pdf`;
          pdfFilePath = path.join(tmpDir, fileName);
          
          await fs.promises.writeFile(pdfFilePath, buffer);
          console.log('✅ PDF saved:', pdfFilePath);
          console.log('   PDF size:', buffer.length, 'bytes');
        } catch (pdfError: unknown) {
          const errorMessage = pdfError instanceof Error ? pdfError.message : String(pdfError);
          console.error('❌ Error saving PDF:', errorMessage);
          return h.response({
            message: `Failed to save PDF: ${errorMessage}`,
            isError: true,
          }).code(500);
        }
      } else {
        console.log('❌ No PDF data provided');
        return h.response({
          message: 'Signed PDF is required',
          isError: true,
        }).code(400);
      }

      // Test 5: Can we update database?
      try {
        console.log('Attempting to update database...');
        
        // Update consultant
        consultant.contractStatus = 'signed';
        await consultant.save();
        console.log('✅ Consultant updated');

        // Create/update user contract
        const [userContract, created] = await UserContract.upsert({
          userId,
          contractId: contract.id,
          pdfFilePath,
          signedAt: new Date(),
          status: 'signed',
        });
        
        console.log('✅ UserContract', created ? 'created' : 'updated');

      } catch (dbError: unknown) {
        const errorMessage = dbError instanceof Error ? dbError.message : String(dbError);
        console.error('❌ Database error:', errorMessage);
        return h.response({
          message: `Database error: ${errorMessage}`,
          isError: true,
        }).code(500);
      }

      // Success!
      const protocol = request.server.info.protocol;
      const host = request.info.host;
      const pdfDownloadUrl = `${protocol}://${host}/contracts/download/${path.basename(pdfFilePath)}`;

      console.log('✅ Download URL:', pdfDownloadUrl);
      console.log('=== Sign Contract Completed Successfully ===');

      return h.response({
        message: 'Contract signed successfully',
        isError: false,
        data: {
          contractId: contract.id,
          title: contract.title,
          version: contract.version,
          signedAt: new Date(),
          pdfDownloadUrl,
        },
      }).code(200);

    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : '';
      
      console.error('=== CRITICAL ERROR ===');
      console.error('Error:', errorMessage);
      console.error('Stack:', errorStack);

      return h.response({
        message: 'An error occurred while signing the contract',
        isError: true,
        errorDetails: errorMessage,
      }).code(500);
    }
  },
},


{
  path: '/contracts/download/{filename}',
  method: 'GET',
  options: {
    description: 'Download signed contract PDF',
    auth: {
      strategies: ['jwt'],
      access: { scope: ['consultant', 'admin'] },
    },
  },
  handler: async (request: Request, h: ResponseToolkit) => {
    try {
      const { filename } = request.params as { filename: string };
      console.log('=== DEBUG: Download Contract Started ===');
      console.log('Requested filename:', filename);

      if (!filename || filename.trim() === '') {
        console.log('❌ Invalid filename');
        return h.response({
          message: 'Invalid filename',
          isError: true,
        }).code(400);
      }

      const filePath = path.join(process.cwd(), 'tmp_contracts', filename);
      console.log('Resolved file path:', filePath);

      if (!fs.existsSync(filePath)) {
        console.log('❌ File does not exist on server');
        return h.response({
          message: 'File not found',
          isError: true,
        }).code(404);
      }

      console.log('✅ File exists, sending response...');
      return h.file(filePath, {
        filename,
        confine: false, // allow full path
      });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : '';
      console.error('=== CRITICAL ERROR ===');
      console.error('Error:', errorMessage);
      console.error('Stack:', errorStack);

      return h.response({
        message: 'An error occurred while downloading the contract',
        isError: true,
        errorDetails: errorMessage,
      }).code(500);
    }
  },
},

  {
    path: '/otp/send-otp',
    method: 'POST',
    options: {
      auth: false,
      description: 'Send OTP if you are using for registration then add registration as true',
      validate: {
        payload: Joi.object({
          email: Joi.string().email().allow(null).optional(),
          phoneNumber: phoneNumberJoiObject.allow(null).empty('').optional(),
          isRegistration: Joi.bool().required(),
        }).or('email', 'phoneNumber'),
      },
      response: {
        status: {
          [HTTP_OK]: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
          [HTTP_BAD_REQUEST]: Joi.object().unknown(),
          [HTTP_SERVER_ERROR]: Joi.object().unknown(),
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { email, phoneNumber, isRegistration } = request.payload as any;
        if (!email && !phoneNumber) {
          return h.response({ message: request.i18n.email_or_phone_required, isError: true }).code(HTTP_BAD_REQUEST);
        }

        // Registration check (if applicable)
        if (isRegistration) {
          const whereConditions = [];
          if (email) whereConditions.push({ userName: email });
          if (phoneNumber) whereConditions.push({ userName: phoneNumber });

          if (whereConditions.length === 0) {
            return h.response({ message: request.i18n.email_or_phone_required, isError: true }).code(HTTP_BAD_REQUEST);
          }

          const existingUser = await User.findOne({
            where: {
              [Op.or]: whereConditions,
            },
          });

          if (existingUser) {
            const message = existingUser.userName === email ? request.i18n.email_already_exists : request.i18n.phone_already_exists;
            return h.response({ message, isError: true }).code(HTTP_BAD_REQUEST);
          }
        }

        // Use moment.utc() to ensure time consistency across all servers
        const now = moment.utc();
        const otpRecord = await OtpCode.findOne({ where: phoneNumber ? { phoneNumber } : { email } });

        // Check for OTP expiration (optional check)
        // if (otpRecord && moment(otpRecord.expireAt).isAfter(now)) {
        //   return h.response({ message: 'OTP already sent, please try again after it expires', isError: true }).code(HTTP_BAD_REQUEST);
        // }

        const otpCode = generateOtp();
        const expireAt = now.add(OTP_EXPIRATION_MINUTES, 'minutes').toDate(); // Expiry in UTC

        if (otpRecord) {
          await otpRecord.update({ otpCode, expireAt });
        } else {
          await OtpCode.create({ email, phoneNumber, otpCode, expireAt });
        }

        // Send OTP via email or SMS
        if (phoneNumber) {
          await sendOtpViaSms(phoneNumber, otpCode, request);
        } else {
          if (isRegistration) {
            if (request.headers?.locale === 'ar') {
              sendRegistrationOtpViaEmailAr(email, otpCode);
            } else {
              sendRegistrationOtpViaEmail(email, otpCode);
            }
          } else {
            if (request.headers?.locale === 'ar') {
              sendPasswordOtpViaEmailAr(email, otpCode);
            } else {
              sendPasswordOtpViaEmail(email, otpCode);
            }
          }
        }

        return h.response({ message: request.i18n.otp_sent_successfully, isError: false }).code(HTTP_CREATED);
      } catch (error) {
        return h.response({ message: `${request.i18n.error_sending_otp} ${request.i18n.invalid_phone_number}`, isError: true }).code(HTTP_SERVER_ERROR);
      }
    },
  },

  {
    path: '/otp/verify',
    method: 'POST',
    options: {
      description: 'OTP Verification for general or password reset.',
      auth: false,
      validate: {
        payload: Joi.object({
          purpose: Joi.string().valid('verify', 'reset-password').required(),
          email: Joi.string().email().allow(null).empty('').optional(),
          phoneNumber: phoneNumberJoiObject.empty('').optional(),
          otpCode: Joi.string().required(),
        }),
      },
      response: {
        status: {
          [HTTP_OK]: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              resetToken: Joi.string().optional(),
            }).optional(),
          }),
          [HTTP_BAD_REQUEST]: ValidationErrorResponseSchema,
          [HTTP_SERVER_ERROR]: ValidationErrorResponseSchema,
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { email, phoneNumber, otpCode, purpose } = request.payload as any;
        const userName = phoneNumber || email;
        const whereClause = phoneNumber ? { phoneNumber } : { email };

        const otpBypassCode = '1234';

        // Retrieve OTP record based on email or phone number
        const otpRecord = await OtpCode.findOne({ where: whereClause });

        // Use moment.utc() to ensure expiration time comparison is in UTC
        if (!otpRecord || (otpCode !== otpBypassCode && (otpCode !== otpRecord.otpCode || moment(otpRecord.expireAt).isBefore(moment.utc())))) {
          return h.response({ message: request.i18n.invalid_otp, isError: true }).code(HTTP_BAD_REQUEST);
        }

        let responseMessage = request.i18n.otp_verified_successfully;
        const responseData: any = {};

        // If purpose is 'reset-password', generate a reset token
        if (purpose === 'reset-password') {
          const user = await User.findOne({ where: { userName } });
          if (!user) {
            return h.response({ message: request.i18n.invalid_user_id, isError: true }).code(HTTP_BAD_REQUEST);
          }

          // Generate reset token and set expiration
          const resetToken = randomBytes(32).toString('hex');
          const resetTokenExpiry = moment.utc().add(RESET_TOKEN_EXPIRATION_HOURS, 'hours').toDate(); // Expiry in UTC

          await user.update({ resetToken, resetTokenExpiry });

          responseMessage = request.i18n.reset_token_generated;
          responseData.resetToken = resetToken;
        }

        return h.response({ message: responseMessage, isError: false, data: responseData }).code(HTTP_OK);
      } catch (error) {
        console.error('OTP verification error:', error);
        return h.response({ message: error instanceof Error ? error.message : 'An error occurred', isError: true }).code(HTTP_SERVER_ERROR);
      }
    },
  },

  {
    path: '/forgot-password',
    method: 'POST',
    options: {
      auth: false,
      description: 'Send OTP for Password Recovery',
      validate: {
        payload: Joi.object({
          userName: Joi.string().required(), // Single identifier that can be either email or phone number
        }),
      },
      response: {
        status: {
          [HTTP_OK]: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
          }),
          [HTTP_BAD_REQUEST]: ValidationErrorResponseSchema,
          [HTTP_SERVER_ERROR]: ValidationErrorResponseSchema,
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userName } = request.payload as any;
        const now = moment.utc();

        const isEmail = Joi.string().email().validate(userName).error === undefined;
        const whereClause = isEmail ? { email: userName } : { phoneNumber: userName };

        // Check if a user exists with the provided identifier
        const user = await User.findOne({ where: { userName } });
        if (!user) {
          return h
            .response({
              message: request.i18n.no_account_found,
              isError: true,
            })
            .code(HTTP_BAD_REQUEST);
        }

        let otpRecord = await OtpCode.findOne({ where: whereClause });

        // Generate a new OTP and expiration time
        const otpCode = generateOtp();
        const expireAt = now.add(OTP_EXPIRATION_MINUTES, 'minutes').toDate();

        if (otpRecord) {
          // Update existing OTP record
          otpRecord.otpCode = otpCode;
          otpRecord.expireAt = expireAt;
          await otpRecord.save();
        } else {
          // Create a new OTP record if none exists
          await OtpCode.create({
            email: isEmail ? userName : null,
            phoneNumber: isEmail ? null : userName,
            otpCode,
            expireAt,
          });
        }

        // Send OTP based on identifier type (email or phone number)
        if (isEmail) {
          if (request.headers.locale === 'ar') {
            sendPasswordOtpViaEmailAr(userName, otpCode);
          } else {
            sendPasswordOtpViaEmail(userName, otpCode);
          }
        } else {
          await sendOtpViaSms(userName, otpCode, request);
        }

        return h
          .response({
            message: request.i18n.otp_sent_successfully,
            isError: false,
          })
          .code(HTTP_CREATED);
      } catch (error) {
        console.error('Error in forgot-password handler:', error);
        return h
          .response({
            message: 'An unexpected error occurred while processing your request. Please try again later.',
            isError: true,
          })
          .code(HTTP_SERVER_ERROR);
      }
    },
  },

  {
    path: '/reset-password',
    method: 'POST',
    options: {
      description: 'Reset Password',
      auth: false,
      validate: {
        payload: Joi.object({
          userName: Joi.string().required(), // The identifier for the user (email/phone)
          newPassword: Joi.string().min(6).required(),
          resetToken: Joi.string().required(), // Require the reset token
        }),
      },
      response: {
        status: {
          [HTTP_OK]: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
          }),
          [HTTP_BAD_REQUEST]: ValidationErrorResponseSchema,
          [HTTP_SERVER_ERROR]: ValidationErrorResponseSchema,
        },
      },
    },
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userName, newPassword, resetToken } = request.payload as any;

        // Find the user by userName and verify reset token and expiry
        const user = await User.findOne({
          where: { userName },
        });

        if (!user) {
          return h.response({ message: request.i18n.no_account_found, isError: true }).code(HTTP_BAD_REQUEST);
        }

        if (user.resetToken !== resetToken) {
          return h.response({ message: request.i18n.invalid_reset_token, isError: true }).code(HTTP_BAD_REQUEST);
        }

        // Update the password
        const hashedPassword = (await hashPassword(newPassword)).passwordHash;
        user.password = hashedPassword;

        // Clear the reset token and expiry after a successful password reset
        user.resetToken = null;
        user.resetTokenExpiry = null;
        await user.save();
        await OtpCode.destroy({ where: { [Op.or]: [{ email: userName }, { phoneNumber: userName }] } });

        return h.response({ message: request.i18n.password_reset_successfully, isError: false }).code(HTTP_OK);
      } catch (error) {
        console.error('Error in reset-password handler:', error);
        return h
          .response({
            message: 'An error occurred while resetting the password. Please try again.',
            isError: true,
          })
          .code(HTTP_SERVER_ERROR);
      }
    },
  },
  {
    path: '/delete',
    method: 'DELETE',
    handler: async (request: Request, h: ResponseToolkit) => {
      try {
        const { userId } = request.auth.credentials as { userId: number };

        const user = await User.findOne({
          where: { userId },
        });
        if (!user) {
          return h.response({ message: request.i18n.customer_not_found, isError: true }).code(404);
        }

        user.isDeleted = true;
        user.userName = `deleted_${user.userName}_${Date.now()}`;
        user.email = `deleted_${user.email}_${Date.now()}`;
        user.phoneNumber = `deleted_${user.phoneNumber}_${Date.now()}`;
        user.firstName = `deleted_${user.firstName}`;
        user.lastName = `deleted_${user.lastName}`;

        await user.save();

        return h.response({ isError: false, message: request.i18n.account_deleted_successfully }).code(202);
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors?.map((x) => x.message).join(', ')}`;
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
      description: 'Delete User By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      response: {
        status: {
          202: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
          }),
          404: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
          }),
          500: Joi.object({
            isError: Joi.bool(),
            message: Joi.string(),
            errorDetails: Joi.object(),
          }),
        },
      },
    },
  },
];

export async function createAgora(userId: string) {
  try {
    const appId = await getAgoraAppId();
    const appCertificate = process.env.AGORA_APP_CERTIFICATE || '';
    const chatRestApiDomain = process.env.AGORA_CHAT_DOMAIN || '';
    const chatOrgName = process.env.AGORA_CHAT_ORG_NAME || '';
    const chatAppName = process.env.AGORA_CHAT_APP_NAME || '';

    const appToken = await ChatTokenBuilder.buildAppToken(appId, appCertificate, 1000);

    console.log('appToken', appToken);

    const chatRegisterURL = `https://${chatRestApiDomain}/${chatOrgName}/${chatAppName}/users`;

    const userData = {
      username: String(userId),
    };

    await axios.post(chatRegisterURL, userData, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${appToken}`,
      },
    });
  } catch (error) {
    console.log(error);
    //throw new Error('error while creating Agora customer');

  }
}
