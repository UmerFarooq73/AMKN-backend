import admin from 'firebase-admin';
import { Consultant } from '../models/consultant';
import { Customer } from '../models/customer';
import { Notification } from '../models/notification';
import { NotificationSender } from '../models/notificationSender';
import { User } from '../models/user';

class PushNotificationService {
  constructor() {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(require('../config/pro-consultant-33d54-firebase-adminsdk-e2pqb-9d12db1282.json')),
      });
    }
  }

  async sendAndSaveNotification(
    firebaseKey: string,
    title: string,
    body: string,
    titleAr?: string,
    bodyAr?: string,
    imgUrl?: string,
    icon?: string,
    senderType?: 'customer' | 'consultant',
    senderId?: number,
    userCurrentLang?: string,
  ) {
    if (!firebaseKey) {
      console.error('❌ Firebase key is missing');
      return;
    }
    const isArabic = userCurrentLang === 'ar';
    const localizedTitle = isArabic && titleAr ? titleAr : title;
    const localizedBody = isArabic && bodyAr ? bodyAr : body;

    // Send Notification via Firebase
    const message: any = {
      token: firebaseKey,
      notification: { title: localizedTitle, body: localizedBody },
      data: {
        ...(titleAr && { titleAr }),
        ...(bodyAr && { bodyAr }),
      },
      ...(imgUrl && { imageUrl: imgUrl }),
      ...(icon && { iconUrl: icon }),
    };

    try {
      await admin.messaging().send(message);
      console.log('✅ Push notification sent successfully.');
    } catch (error) {
      console.error('❌ Failed to send notification:', error);
      return;
    }

    try {
      // Save Notification in Database
      const notification = await Notification.create({ title, titleAr, body, bodyAr, imgUrl, icon });

      if (senderType && senderId) {
        const senderData: Record<string, any> = {
          notificationId: notification.notificationId,
          isRead: false,
          ...(senderType === 'customer' ? { customerId: senderId } : { consultantId: senderId }),
        };

        await NotificationSender.create(senderData);
      }
    } catch (error) {
      console.error('❌ Error saving notification to database:', error);
    }
  }

  async notifyCustomer({ customerId, title, body, titleAr, bodyAr }: any) {
    try {
      const customer = await Customer.findByPk(customerId, {
        include: {
          model: User,
          as: 'user',
        },
      });

      if (!customer?.user?.isNotification || !customer.firebaseKey) {
        console.warn(`⚠️ Customer ${customerId} not found or has notifications disabled.`);
        return;
      }

      await this.sendAndSaveNotification(customer.firebaseKey, title, body, titleAr, bodyAr, undefined, undefined, 'customer', customerId, customer.user.currentLanguage);
    } catch (error) {
      console.error('❌ Error notifying customer:', error);
    }
  }

  async notifyConsultant({ consultantId, title, body, titleAr, bodyAr }: any) {
    try {
      const consultant = await Consultant.findByPk(consultantId, {
        include: {
          model: User,
          as: 'user',
        },
      });

      if (!consultant?.user?.isNotification || !consultant.firebaseKey) {
        console.warn(`⚠️ Consultant ${consultantId} not found or has notifications disabled.`);
        return;
      }

      await this.sendAndSaveNotification(consultant.firebaseKey, title, body, titleAr, bodyAr, undefined, undefined, 'consultant', consultantId, consultant.user.currentLanguage);
    } catch (error) {
      console.error('❌ Error notifying consultant:', error);
    }
  }
}

export const pushNotificationService = new PushNotificationService();
