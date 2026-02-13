import { Sequelize, Options } from 'sequelize';
import { establishRelationsCustomer, initializeCustomer } from './../models/customer';
import { establishRelationsUserLanguage, initializeUserLanguage } from './../models/userLanguage';
import { establishRelationsConsultantEducation, initializeConsultantEducation } from './../models/consultantEducation';
import { establishRelationsConsultantExperience, initializeConsultantExperience } from './../models/consultantExperience';
import { establishRelationsLicensesCertificates, initializeLicensesCertificates } from './../models/licensesCertificates';
import { establishRelationsBooking, initializeBooking } from './../models/booking';
import { establishRelationsService, initializeService } from './../models/service';
import { establishRelationsMessage, initializeMessage } from './../models/message';
import { establishRelationsConsultant, initializeConsultant, initializeConsultantWorkingHours, ConsultantWorkingHours } from './../models/consultant';
import { establishRelationsNotificationSender, initializeNotificationSender } from './../models/notificationSender';
import { establishRelationsBookingStatusHistory, initializeBookingStatusHistory } from './../models/bookingStatusHistory';
import { establishRelationsWalletTransaction, initializeWalletTransaction } from './../models/walletTransaction';
import { initializeOtpCode } from './../models/otpCode';
import { establishRelationsWithdrawRequest, initializeWithdrawRequest } from './../models/withDrawRequest';
import { establishRelationsUser, initializeUser } from './../models/user';
import { establishRelationsNotification, initializeNotification } from './../models/notification';
import { establishRelationsRating, initializeRating } from './../models/rating';
import { establishRelationsRole, initializeRole } from './../models/role';
import { establishRelationsChatSession, initializeChatSession } from './../models/chatSession';
import { establishRelationsCustomerInterest, initializeCustomerInterest } from './../models/customerInterest';
import { establishRelationsLanguage, initializeLanguage } from './../models/language';
import { establishRelationsConsultantService, initializeConsultantService } from './../models/consultantService';
import { establishRelationsBookingPayment, initializeBookingPayment } from './../models/bookingPayment';
import { establishRelationsConsultationRequest, initializeConsultationRequest } from './../models/consultationRequest';
import { initializeFAQ, establishRelationsFAQ } from './../models/faq';
import { initializeSystemConfiguration } from './../models/systemConfiguration';
import { seedServices } from '../../seeders/seedServices';
import { seedAdminUser } from '../../seeders/seedAdmin';
import { seedLanguages } from '../../seeders/seedLanguages';
import { seedRoles } from '../../seeders/seedRoles';
import { establishRelationsContactMessage, initializeContactMessage } from '../models/customerMessage';
import { seedFAQs } from '../../seeders/seederFaq';
import { establishRelationsConsultationConsultantRequirement, initializeConsultationConsultantRequirement } from '../models/consultationConsultantRequirement';
import { seedSystemConfigurations } from '../../seeders/seedConfiguration';
import cron from 'node-cron';
import { processEscrowEntries } from '../util/cronLogic';
import { processCompleteBookings } from '../util/cronCompleteBookings';
import { establishRelationsEscrow, initializeEscrow } from '../models/escrow';
import { establishRelationsBookingAttachment, initializeAttachment } from '../models/bookingAttachment';
import { establishRelationsBookingReportAttachment, initializeBookingReportAttachment } from '../models/BookingReportAttachment';
import { processBookingReminders } from '../util/cronReminder';
import { initializeBanner } from '../models/banner';
import { initializeDataDeletionRequest } from '../models/deleteRequest';
import { initializeContract, establishRelationsContract } from '../models/contract';
import { initializeUserContract, establishRelationsUserContract } from '../models/userContract';
import { initializeConsultantBid, establishRelationsConsultantBid } from '../models/consultantBid';
import { initializeJobPosting, establishRelationsJobPosting } from '../models/jobPosting';


const CONFIG: Options = {
  host: process.env.DB_HOST,
  dialect: 'postgres',
  port: Number(process.env.DB_PORT),
  timezone: '+00:00',
  logging: false,
  pool: {
    max: 20,
    min: 5,
    acquire: 60000,
    idle: 20000,
  },
};

export const sequelize = new Sequelize(process.env.DB_NAME as string, process.env.DB_USER as string, process.env.DB_PASS as string, CONFIG);

sequelize
  .authenticate()
  .then(() => {
    console.log('SQL connected');
  })
  .catch((err) => {
    console.error('Error on connection:', err);
    console.error(err.stack);
  });

initializeCustomer(sequelize);
initializeUserLanguage(sequelize);
initializeBooking(sequelize);
initializeService(sequelize);
initializeMessage(sequelize);
initializeConsultant(sequelize);
initializeConsultantWorkingHours(sequelize);
initializeNotificationSender(sequelize);
initializeBookingStatusHistory(sequelize);
initializeWalletTransaction(sequelize);
initializeOtpCode(sequelize);
initializeUser(sequelize);
initializeNotification(sequelize);
initializeRating(sequelize);
initializeRole(sequelize);
initializeChatSession(sequelize);
initializeCustomerInterest(sequelize);
initializeLanguage(sequelize);
initializeConsultantService(sequelize);
initializeConsultantEducation(sequelize);
initializeConsultantExperience(sequelize);
initializeLicensesCertificates(sequelize);
initializeBookingPayment(sequelize);
initializeContactMessage(sequelize);
initializeConsultationRequest(sequelize);
initializeSystemConfiguration(sequelize);
initializeFAQ(sequelize);
initializeConsultationConsultantRequirement(sequelize);
initializeEscrow(sequelize);
initializeWithdrawRequest(sequelize);
initializeAttachment(sequelize);
initializeBookingReportAttachment(sequelize);
initializeBanner(sequelize);
initializeDataDeletionRequest(sequelize);
initializeContract(sequelize);
initializeUserContract(sequelize);
initializeConsultantBid(sequelize);
initializeJobPosting(sequelize);

establishRelationsCustomer();
establishRelationsUserLanguage();
establishRelationsBooking();
establishRelationsService();
establishRelationsMessage();
establishRelationsConsultant();
establishRelationsNotificationSender();
establishRelationsBookingStatusHistory();
establishRelationsWalletTransaction();
establishRelationsUser();
establishRelationsNotification();
establishRelationsRating();
establishRelationsRole();
establishRelationsChatSession();
establishRelationsCustomerInterest();
establishRelationsLanguage();
establishRelationsConsultantService();
establishRelationsConsultantEducation();
establishRelationsConsultantExperience();
establishRelationsLicensesCertificates();
establishRelationsBookingPayment();
establishRelationsContactMessage();
establishRelationsConsultationRequest();
establishRelationsFAQ();
establishRelationsConsultationConsultantRequirement();
establishRelationsEscrow();
establishRelationsBookingAttachment();
establishRelationsWithdrawRequest();
establishRelationsBookingReportAttachment();
establishRelationsContract();
establishRelationsUserContract();
establishRelationsConsultantBid();
establishRelationsJobPosting();

// Custom sync function to exclude ConsultantWorkingHours
async function syncDatabase() {
  try {
    // Get all models from sequelize
    const models = Object.values(sequelize.models);
    
    // Sync all models except ConsultantWorkingHours
    for (const model of models) {
      if (model.name !== 'ConsultantWorkingHours') {
        await model.sync({ alter: true });
        console.log(`Synced model: ${model.name}`);
      } else {
        console.log(`Skipped sync for model: ${model.name} (table already exists)`);
      }
    }
    
    console.log('Database sync completed successfully');
  } catch (error) {
    console.error('Error syncing database:', error);
    throw error;
  }
}

syncDatabase()
  .then(async () => {
    console.log('db synced');

    await seedRoles();
    await seedServices();
    await seedAdminUser();
    await seedLanguages();
    await seedFAQs();
    await seedSystemConfigurations();

    let isJobRunning = false;
    let isBookingJobRunning = false;
    let isReminderJobRunning = false;

    // every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      if (isJobRunning) {
        console.log('Previous job is still running. Skipping this run.');
        return;
      }

      isJobRunning = true;
      console.log('Cron job started: Processing escrow entries... 🕰️');

      try {
        await processEscrowEntries();
        console.log('Cron job completed: Escrow entries processed successfully.');
      } catch (err) {
        console.error('Error in processing escrow entries:', err);
      } finally {
        isJobRunning = false;
      }
    });

    cron.schedule('* * * * *', async () => {
      if (isBookingJobRunning) {
        console.log('Previous booking job is still running. Skipping this run.');
        return;
      }

      isBookingJobRunning = true;
      console.log('Cron job started: Processing bookings... 🕰️');

      try {
        await processCompleteBookings();
        console.log('Cron job completed: Bookings processed successfully.');
      } catch (err) {
        console.error('Error in processing bookings:', err);
      } finally {
        isBookingJobRunning = false;
      }
    });

    cron.schedule('*/1 * * * *', async () => {
      if (isReminderJobRunning) {
        console.log('Previous reminder job is still running. Skipping this run.');
        return;
      }

      isReminderJobRunning = true;
      console.log('Cron job started: Processing 15-minute reminders... 🕰️');

      try {
        await processBookingReminders();
        console.log('Cron job completed: 15-minute reminders processed successfully.');
      } catch (err) {
        console.error('Error in processing 15-minute reminders:', err);
      } finally {
        isReminderJobRunning = false;
      }
    });
  })
  .catch((err) => {
    console.log('Error syncing the database: ', err);
  });