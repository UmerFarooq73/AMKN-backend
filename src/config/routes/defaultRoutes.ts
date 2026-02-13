import { BookingRoutes } from '../../areas/default/controller/booking';
import { BookingStatusHistoryRoutes } from '../../areas/default/controller/bookingStatusHistory';
import { ConsultantRoutes } from '../../areas/default/controller/consultant';
import { CustomerRoutes } from '../../areas/default/controller/customer';
import { MessageRoutes } from '../../areas/default/controller/message';
import { NotificationSenderRoutes } from '../../areas/default/controller/notificationSender';
import { ServiceRoutes } from '../../areas/default/controller/service';
import { UserLanguageRoutes } from '../../areas/default/controller/userLanguage';
import { WalletTransactionRoutes } from '../../areas/default/controller/walletTransaction';
import { WithdrawRequestRoutes } from '../../areas/default/controller/withdrawRequest';
import { RouteConfig } from '../../util/routeConfig';
// import { OtpCodeRoutes } from '../../areas/default/controller/otpCode';
import { AdminRoutes } from '../../areas/default/controller/admin';
import { ChatSessionRoutes } from '../../areas/default/controller/chatSession';
import { ConsultantServiceRoutes } from '../../areas/default/controller/consultantService';
import { CustomerInterestRoutes } from '../../areas/default/controller/customerInterest';
import { FaqRoutes } from '../../areas/default/controller/faq';
import { LanguageRoutes } from '../../areas/default/controller/language';
import { MeetingRoutes } from '../../areas/default/controller/meeting';
import { NotificationRoutes } from '../../areas/default/controller/notification';
import { RatingRoutes } from '../../areas/default/controller/rating';
import { RoleRoutes } from '../../areas/default/controller/role';
import { configurationRoutes } from '../../areas/default/controller/systemConfiguration';
import { UserRoutes } from '../../areas/default/controller/user';
import { AuthRoutes } from '../../areas/default/controller/userAuth';
import { BannerRoutes } from '../../areas/default/controller/banner';
import { supportRoutes } from '../../areas/default/controller/support';
import { AiNotesRoutes } from '../../areas/default/controller/aiNotes.controller';
import { ConsultantBidRoutes } from '../../areas/default/controller/bid';
import { JobPostingRoutes } from '../../areas/default/controller/jobPosting';

export const defaultRoutes: RouteConfig[] = [
  { path: '/admin', tags: ['api', 'Admin'], routes: AdminRoutes },
  { path: '/faqs', tags: ['api', 'Faq'], routes: FaqRoutes },
  { path: '/customers', tags: ['api', 'Customer'], routes: CustomerRoutes },
  { path: '/userLanguages', tags: ['api', 'UserLanguage'], routes: UserLanguageRoutes },
  { path: '/bookings', tags: ['api', 'Booking'], routes: BookingRoutes },
  { path: '/services', tags: ['api', 'Service'], routes: ServiceRoutes },
  { path: '/messages', tags: ['api', 'Message'], routes: MessageRoutes },
  { path: '/consultants', tags: ['api', 'Consultant'], routes: ConsultantRoutes },
  { path: '/notificationSenders', tags: ['api', 'NotificationSender'], routes: NotificationSenderRoutes },
  { path: '/bookingStatusHistories', tags: ['api', 'BookingStatusHistory'], routes: BookingStatusHistoryRoutes },
  { path: '/walletTransactions', tags: ['api', 'WalletTransaction'], routes: WalletTransactionRoutes },
  { path: '/withdrawRequest', tags: ['api', 'withdrawRequest'], routes: WithdrawRequestRoutes },
  // { path: '/otpCodes', tags: ['api', 'OtpCode'], routes: OtpCodeRoutes },
  { path: '/users', tags: ['api', 'User'], routes: UserRoutes },
  { path: '/userAuth', tags: ['api', 'UserAuth'], routes: AuthRoutes },
  { path: '/notifications', tags: ['api', 'Notification'], routes: NotificationRoutes },
  { path: '/ratings', tags: ['api', 'Rating'], routes: RatingRoutes },
  { path: '/roles', tags: ['api', 'Role'], routes: RoleRoutes },
  { path: '/chatSessions', tags: ['api', 'ChatSession'], routes: ChatSessionRoutes },
  { path: '/customerInterests', tags: ['api', 'CustomerInterest'], routes: CustomerInterestRoutes },
  { path: '/languages', tags: ['api', 'Language'], routes: LanguageRoutes },
  { path: '/consultantServices', tags: ['api', 'ConsultantService'], routes: ConsultantServiceRoutes },
  // { path: '/consultationRequest', tags: ['api', 'ConsultationRequest'], routes: RequestRoutes },
  { path: '/systemConfiguration', tags: ['api', 'systemConfiguration'], routes: configurationRoutes },
  { path: '/meetings', tags: ['api', 'Meeting'], routes: MeetingRoutes },
  { path: '/banners', tags: ['api', 'Banner'], routes: BannerRoutes },
  { path: '', tags: ['api', 'Support'], routes: supportRoutes },
  { path: '/api/ai-notes', tags: ['api', 'AiNotes'], routes: AiNotesRoutes },
  { path: '/bid', tags: ['api', 'ConsultantBid'], routes: ConsultantBidRoutes },
    { path: '/jobPosting', tags: ['api', 'JobPosting'], routes: JobPostingRoutes },

];
