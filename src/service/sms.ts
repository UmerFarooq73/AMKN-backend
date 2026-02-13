const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const companyPhoneNumber = process.env.TWILIO_PHONE_NUMBER;
const client = require('twilio')(accountSid, authToken);

export const sendOtpViaSms = async (phoneNumber: string, otpCode: string, request: any) => {
  try {
    const messageBody =
      request.headers.locale === 'ar'
        ? `رمز التحقق الخاص بك من أمكن هو [${otpCode}]. ستنتهي صلاحية الرمز خلال 120 ثانية.
    
يرجى إدخاله لإكمال العملية.`
        : `Your AMKN One-Time Password (OTP) is [${otpCode}]. This code will expire in 120 sec. 
Please enter it promptly to complete the process.`;

    const message = await client.messages.create({
      body: messageBody,
      from: companyPhoneNumber,
      to: phoneNumber,
    });
    return message.sid;
  } catch (error: any) {
    console.error(`Failed to send SMS to ${phoneNumber}: ${error.message}`);
    throw error;
  }
};
