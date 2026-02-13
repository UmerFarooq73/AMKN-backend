import { Request, ResponseToolkit, ServerRoute } from '@hapi/hapi';
import { ChatTokenBuilder, RtcRole, RtcTokenBuilder } from 'agora-token';
import Joi from 'joi';
import { BaseError } from 'sequelize';
import { Booking } from '../../../models/booking';
import { Consultant } from '../../../models/consultant';
import { Customer } from '../../../models/customer';
import { User } from '../../../models/user';
import { pushNotificationService } from '../../../service/pushNotification';
import { getAgoraAppId } from '../../../util/helper';
import { IMeeting } from './../interface/meeting';
import { bookingParamValidator } from './../validator/booking';
import { meetingPayloadValidator } from './../validator/meeting';

const appCertificate = process.env.AGORA_APP_CERTIFICATE || '';

export const MeetingRoutes: ServerRoute[] = [
  {
    path: '/generate-token/{bookingId}',
    method: 'POST',
    handler: async (request: Request | any, h: ResponseToolkit) => {
      try {
        const payload = request.payload as IMeeting;

        const booking = await Booking.findOne({
          where: {
            bookingId: request.params.bookingId,
          },
        });

        if (!booking) {
          return h.response({ isError: true, message: request.i18n.invalid_booking_id }).code(404);
        }

        const { userId } = request.auth.credentials as { userId: number };
        const startTime = new Date(booking.startTime);
        const endTime = new Date(booking.endTime);
        const currentTime = new Date();

        if (startTime > currentTime) {
          return h.response({ isError: true, message: 'Meeting is not yet started' }).code(400);
        }

        if (endTime < currentTime) {
          return h.response({ isError: true, message: 'Meeting has already ended' }).code(400);
        }

        const { channelName } = payload;

        try {
          const appId = await getAgoraAppId();

          const rtcToken = RtcTokenBuilder.buildTokenWithUid(
            appId,
            appCertificate,
            channelName,
            String(userId),
            RtcRole.SUBSCRIBER,
            Math.floor(endTime.getTime() / 1000),
            Math.floor(endTime.getTime() / 1000),
          );

          const rtmToken = ChatTokenBuilder.buildUserToken(appId, appCertificate, String(userId), Math.floor(endTime.getTime() / 1000));

          const consultantUserId = booking.consultantUserId;
          const customerUserId = booking.customerUserId;

          if (!booking.isSessionStarted) {
            booking.isSessionStarted = true;
            await booking.save();
            if (request.auth.credentials?.role?.title! == 'customer') {
              pushNotificationService.notifyConsultant({
                consultantId: booking.consultantId,
                title: 'Session Has Started! Consultee Joined! 📹',
                body: 'Consultation session has started! Tap to join now.',
                titleAr: 'بدأت الجلسة! 📹',
                bodyAr: ' بدأت جلسة الاستشارة! اضغط للانضمام الآن',
              });
            } else {
              pushNotificationService.notifyCustomer({
                customerId: booking.customerId,
                title: 'Session Has Started! Consultant Joined! 📹',
                body: 'Consultation session has started! Tap to join now.',
                titleAr: 'بدأت الجلسة! 📹',
                bodyAr: 'بدأت جلسة الاستشارة! اضغط للانضمام الآن.',
              });
            }
          }

          return h
            .response({
              isError: false,
              message: 'token generated successfully',
              data: { rtcToken, rtmToken, consultantUserId, customerUserId },
            })
            .code(200);
        } catch (error) {
          return h.response({ isError: true, message: 'Error generating token' }).code(400);
        }
      } catch (err: any) {
        const errors = err?.errors as BaseError[];
        if (errors) {
          err.message = `Type: ${err?.name},  ${errors && errors.map((x) => x.message).join(', ')}`;
        }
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
      description: 'Update Booking By ID',
      auth: {
        strategies: ['jwt'],
        access: [{ scope: ['customer', 'consultant'] }],
      },
      validate: {
        params: bookingParamValidator,
        payload: meetingPayloadValidator,
      },
      response: {
        status: {
          200: Joi.object({
            message: Joi.string(),
            isError: Joi.bool(),
            data: Joi.object({
              rtcToken: Joi.string().optional(),
              rtmToken: Joi.string().optional(),
              consultantUserId: Joi.number().optional(),
              customerUserId: Joi.number().optional(),
            }).optional(),
          }),
          404: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
          500: Joi.object({
            message: Joi.string().required(),
            statusCode: Joi.number().optional(),
            error: Joi.string().optional(),
            validation: Joi.any().optional(),
            isError: Joi.bool().optional(),
          }),
        },
      },
    },
  },
];
