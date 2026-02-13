// src/util/cronReminders.ts
import { Op } from 'sequelize';
import { Booking } from '../models/booking';
import { pushNotificationService } from '../service/pushNotification';

export async function processBookingReminders() {
  try {
    const now = new Date();
    const reminderFifteenTime = new Date(now.getTime() + 15 * 60000); // 15 minutes ahead
    // 16 minutes ahead
    const reminderSixteenTime = new Date(now.getTime() + 16 * 60000);

    console.log('[Reminder] Checking for bookings starting in 15 minutes...');

    const bookings = await Booking.findAll({
      where: {
        startTime: {
          [Op.between]: [reminderFifteenTime, reminderSixteenTime],
        },
        status: 'confirmed',
      },
    });

    console.log(`[Reminder] Found ${bookings.length} bookings starting in 15 minutes. `);

    for (const booking of bookings) {
      const { customerId, consultantId } = booking;

      if (customerId) {
        await pushNotificationService.notifyCustomer({
          customerId,
          title: 'Consultation Reminder ⏰',
          body: 'Your booked consultation session is starting in 15 minutes. Get ready',
          titleAr: 'تذكير الاستشارة ⏰',
          bodyAr: 'ستبدأ جلسة الاستشارة الخاصة بك خلال 15 دقيقة. استعد!',
        });
      }
      if (consultantId) {
        await pushNotificationService.notifyConsultant({
          consultantId,
          title: 'Consultation Reminder ⏰',
          body: 'A consultation session is starting in 15 minutes. Get ready!',
          titleAr: 'تذكير الاستشارة ⏰',
          bodyAr: 'ستبدأ جلسة الاستشارة خلال 15 دقيقة. استعد',
        });
      }
    }

    console.log('[Reminder] Booking reminders processed successfully.');
  } catch (error) {
    console.error('[Reminder] Error processing booking reminders:', error);
  }
}
