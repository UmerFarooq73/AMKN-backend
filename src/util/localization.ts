import fs from 'fs';
import path from 'path';

export interface Localization {
  internal_error: any;
  booking_reported_success: any;
  comment_empty: any;
  already_reported: any;
  booking_not_completed: any;
  invalid_phone_number: any;
  phone_already_exists: any;
  email_already_exists: any;
  booking_already_exists: string;
  booking_created: string;
  invalid_booking_id: string;
  booking_updated: string;
  booking_deleted: string;
  payment_updated: string;
  invoice_downloaded: string;
  error_uploading_file: string;
  rating_created: string;
  attachment_created: string;
  custom_consultancy_submitted: string;
  consultancy_request_error: string;
  customer_not_found: string;
  price_calculated: string;
  booking_not_found: string;
  escrow_not_found: string;
  reporting_window_expired: string;
  internal_server_error: string;
  start_time_must_be_future: string;
  consultant_not_found: string;
  consultant_not_available: string | any;
  time_slot_reserved: string;
  slot_available: string;
  payment_successful: string;
  user_created: string;
  invalid_user_id: string;
  user_updated: string;
  password_changed: string;
  invalid_role_type: string;
  phone_already_in_use: string;
  email_already_in_use: string;
  login_successful: string;
  error_during_login: string;
  error_sending_otp: string;
  invalid_otp: string;
  credentials_invalid: string;
  access_denied: string;
  hello: string;
  email_or_phone_required: string;
  verifiy_with_otp: string;
  invalid_credentials_phone_or_email_format: string;
  account_not_active: string;
  otp_sent_successfully: string;
  otp_verified_successfully: string;
  reset_token_generated: string;
  no_account_found: string;
  invalid_reset_token: string;
  password_reset_successfully: string;
  account_deleted_successfully: string;
}

const loadLocale = (locale: string): Localization => {
  const filePath = path.join(__dirname, `../locales/${locale}.json`);
  if (fs.existsSync(filePath)) {
    return require(filePath);
  }
  return require(path.join(__dirname, '../locales/en.json')); // Default to English
};

export default loadLocale;
