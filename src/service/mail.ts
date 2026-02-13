const axios = require('axios');
const querystring = require('querystring');
const path = require('path');
const fs = require('fs/promises');

const tenantId = process.env.TENANT_ID as string;
const clientId = process.env.CLIENT_ID as string;
const clientSecret = process.env.CLIENT_SECRET as string;
const senderEmail = get24SevenSmtpSender();
const scope = 'https://graph.microsoft.com/.default';
const tokenEndpoint = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

async function getAccessToken() {
  try {
    const tokenResponse = await axios.post(
      tokenEndpoint,
      querystring.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        scope: scope,
        grant_type: 'client_credentials',
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      },
    );
    return tokenResponse.data.access_token;
  } catch (error) {
    console.error('Error fetching access token:', error);
    throw new Error('Failed to fetch access token');
  }
}

async function sendEmail(toEmail: any, subject: any, content: any) {
  try {
    const accessToken = await getAccessToken();
    const graphEndpoint = `https://graph.microsoft.com/v1.0/users/${senderEmail}/sendMail`;

    const messageHtml = await generateEmailTemplate(content, 'AMKN');

    const mailData = {
      message: {
        subject: subject,
        body: {
          contentType: 'Html',
          content: messageHtml,
        },
        toRecipients: [
          {
            emailAddress: { address: toEmail },
          },
        ],
      },
    };

    const emailResponse = await axios.post(graphEndpoint, mailData, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    return emailResponse.data;
  } catch (error: any) {
    console.error('Error sending email:', error.response);
    //throw new Error('Failed to send email');
  }
}

async function sendEmailAr(toEmail: any, subject: any, content: any) {
  try {
    const accessToken = await getAccessToken();
    const graphEndpoint = `https://graph.microsoft.com/v1.0/users/${senderEmail}/sendMail`;

    const messageHtml = await generateEmailTemplateAr(content, 'AMKN');

    const mailData = {
      message: {
        subject: subject,
        body: {
          contentType: 'Html',
          content: messageHtml,
        },
        toRecipients: [
          {
            emailAddress: { address: toEmail },
          },
        ],
      },
    };

    const emailResponse = await axios.post(graphEndpoint, mailData, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    return emailResponse.data;
  } catch (error) {
    console.error('Error sending email:', error);
    //throw new Error('Failed to send email');
  }
}

function get24SevenSmtpSender() {
  return 'No-reply@amkn.com.sa';
}

interface EmailContent {
  title: string;
  heading: string;
  body: string;
  ctaText?: string;
  ctaUrl?: string;
  additionalInfo?: string;
}

const generateEmailTemplate = async (content: EmailContent, companyName: string = 'ProConsultant') => {
  const imagePath = path.join(__dirname, '..', 'assests', 'logo.png');
  const imageBuffer = await fs.readFile(imagePath);
  const base64Image = imageBuffer.toString('base64');
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${content.title}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style>
    body, table, td {font-family: Arial, Helvetica, sans-serif !important;}
    @media screen and (max-width: 600px) {
      .responsive-table {
        width: 100% !important;
      }
      .responsive-column {
        display: block !important;
        width: 100% !important;
      }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f7f7f7; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse; background-color: #f7f7f7;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0" class="responsive-table" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <!-- Header with Logo -->
          <tr>
            <td align="center" style="padding: 40px 0;">
              <img src="https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/logo%2Femail_logo.png?alt=media&token=0651114c-593b-488c-9021-84265397047f" alt="${companyName} Logo" style="display: block; width: auto; height: auto; max-width: 100%; max-height: 80px;">
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 0 30px 40px;">
              <h1 style="margin: 0 0 20px; color: #333333; font-size: 28px; line-height: 1.3; text-align: center; font-weight: bold;">
                ${content.heading}
              </h1>
              <p style="margin: 0 0 20px; color: #555555; font-size: 16px; line-height: 1.6;">
                ${content.body}
              </p>
              
              ${
                content.ctaText && content.ctaUrl
                  ? `
              <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 30px 0;">
                    <a href="${content.ctaUrl}" target="_blank" style="display: inline-block; padding: 14px 30px; background-color: #008080; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px; transition: background-color 0.3s ease;">
                      ${content.ctaText}
                    </a>
                  </td>
                </tr>
              </table>
              `
                  : ''
              }
              
              ${
                content.additionalInfo
                  ? `
              <p style="margin: 20px 0 0; color: #777777; font-size: 14px; line-height: 1.5; font-style: italic;">
                ${content.additionalInfo}
              </p>
              `
                  : ''
              }
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #f8f8f8; border-radius: 0 0 8px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td class="responsive-column" style="padding: 0 0 20px; text-align: center;">
                    <p style="margin: 0; color: #999999; font-size: 14px;">
                      © ${new Date().getFullYear()} ${companyName}. All rights reserved.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td class="responsive-column" style="text-align: center;">
                    <a href="#" target="_blank" style="display: inline-block; margin: 0 5px; color: #008080; text-decoration: none; font-size: 14px;">Privacy Policy</a>
                    <span style="color: #999999;">|</span>
                    <a href="#" target="_blank" style="display: inline-block; margin: 0 5px; color: #008080; text-decoration: none; font-size: 14px;">Unsubscribe</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};
const generateEmailTemplateAr = async (content: EmailContent, companyName: string = 'ProConsultant') => {
  const imagePath = path.join(__dirname, '..', 'assests', 'logo.png');
  const imageBuffer = await fs.readFile(imagePath);
  const base64Image = imageBuffer.toString('base64');
  return `
<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${content.title}</title>
  <!--[if mso]>
  <noscript>
    <xml>
      <o:OfficeDocumentSettings>
        <o:PixelsPerInch>96</o:PixelsPerInch>
      </o:OfficeDocumentSettings>
    </xml>
  </noscript>
  <![endif]-->
  <style>
    body, table, td {font-family: Arial, Helvetica, sans-serif !important;}
    @media screen and (max-width: 600px) {
      .responsive-table {
        width: 100% !important;
      }
      .responsive-column {
        display: block !important;
        width: 100% !important;
      }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #f7f7f7; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; direction: rtl;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse; background-color: #f7f7f7;">
    <tr>
      <td align="center" style="padding: 40px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0" class="responsive-table" style="width: 100%; max-width: 600px; border-collapse: collapse; background-color: white; border-radius: 8px; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
          <!-- Header with Logo -->
          <tr>
            <td align="center" style="padding: 40px 0;">
              <img src="https://firebasestorage.googleapis.com/v0/b/pro-consultant-33d54.firebasestorage.app/o/logo%2Femail_logo.png?alt=media&token=0651114c-593b-488c-9021-84265397047f" alt="${companyName} Logo" style="display: block; width: auto; height: auto; max-width: 100%; max-height: 80px;">
            </td>
          </tr>
          
          <!-- Main Content -->
          <tr>
            <td style="padding: 0 30px 40px;">
              <h1 style="margin: 0 0 20px; color: #333333; font-size: 28px; line-height: 1.3; text-align: center; font-weight: bold;">
                ${content.heading}
              </h1>
              <p style="margin: 0 0 20px; color: #555555; font-size: 16px; line-height: 1.6; text-align: right;">
                ${content.body}
              </p>
              
              ${
                content.ctaText && content.ctaUrl
                  ? `
              <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding: 30px 0;">
                    <a href="${content.ctaUrl}" target="_blank" style="display: inline-block; padding: 14px 30px; background-color: #008080; color: #ffffff; text-decoration: none; border-radius: 4px; font-weight: bold; font-size: 16px; text-transform: uppercase; letter-spacing: 0.5px; transition: background-color 0.3s ease;">
                      ${content.ctaText}
                    </a>
                  </td>
                </tr>
              </table>
              `
                  : ''
              }
              
              ${
                content.additionalInfo
                  ? `
              <p style="margin: 20px 0 0; color: #777777; font-size: 14px; line-height: 1.5; font-style: italic; text-align: right;">
                ${content.additionalInfo}
              </p>
              `
                  : ''
              }
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 30px; background-color: #f8f8f8; border-radius: 0 0 8px 8px;">
              <table role="presentation" cellpadding="0" cellspacing="0" style="width: 100%; border-collapse: collapse;">
                <tr>
                  <td class="responsive-column" style="padding: 0 0 20px; text-align: center;">
                    <p style="margin: 0; color: #999999; font-size: 14px;">
                      © ${new Date().getFullYear()} ${companyName}. جميع الحقوق محفوظة.
                    </p>
                  </td>
                </tr>
                <tr>
                  <td class="responsive-column" style="text-align: center;">
                    <a href="#" target="_blank" style="display: inline-block; margin: 0 5px; color: #008080; text-decoration: none; font-size: 14px;">سياسة الخصوصية</a>
                    <span style="color: #999999;">|</span>
                    <a href="#" target="_blank" style="display: inline-block; margin: 0 5px; color: #008080; text-decoration: none; font-size: 14px;">إلغاء الاشتراك</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;
};

export const sendRegistrationOtpViaEmail = async (email: string, otpCode: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Registration Request OTP',
    heading: 'Registration Request OTP',
    body: `
      <p>Dear User,</p>
      <p>Thank you for registering with AMKN. To complete your registration, please use the following One-Time Password (OTP):</p>
      <p><strong>OTP Code: ${otpCode}</strong></p>
      <p>Expiry Time: 120 sec</p>
      <p>If you did not initiate this registration, please ignore this email.</p>
      <p>If you need any assistance, feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
      <p>Best regards,</p>
      <p>Team AMKN</p>
    `,
  };

  return sendEmail(email, 'Registration Request OTP', content);
};

export const sendRegistrationOtpViaEmailAr = async (email: string, otpCode: string): Promise<string> => {
  const content: EmailContent = {
    title: 'رمز التحقق لطلب التسجيل',
    heading: 'طلب رمز التحقق لطلب التسجيل',
    body: `
      <p>عزيزي المستخدم،</p>
      <p>شكرًا لتسجيلك في أمكن. لإكمال تسجيلك، يرجى استخدام رمز التحقق لمرة واحدة (OTP):</p>
      <p><strong>رمز التحقق: ${otpCode}</strong></p>
      <p>وقت انتهاء الصلاحية: 120 ثانية</p>
      <p>إذا لم تكن قد قمت بهذه التسجيل، يرجى تجاهل هذا البريد الإلكتروني.</p>
      <p>إذا كنت بحاجة إلى أي مساعدة، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
      <p>مع أطيب التحيات،</p>
      <p>فريق أمكن</p>
    `,
  };

  return sendEmailAr(email, 'رمز التحقق لطلب التسجيل', content);
};

export const sendPasswordOtpViaEmail = async (email: string, otpCode: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Password Recovery Request OTP',
    heading: 'Password Recovery Request OTP',
    body: `
      <p>Dear User,</p>
      <p>We received a request to reset your password for your AMKN account. To proceed, please use the following One-Time Password (OTP):</p>
      <p><strong>OTP Code:</strong> ${otpCode}</p>
      <p><strong>Expiry Time:</strong> 60 sec</p>
      <p>If you did not request a password reset, please ignore this email. Your password will remain unchanged.</p>
      <p>If you need any assistance, feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
      <p>Best regards,</p>
      <p>Team AMKN</p>
    `,
  };

  return sendEmail(email, 'Password Recovery Request OTP', content);
};

export const sendPasswordOtpViaEmailAr = async (email: string, otpCode: string): Promise<string> => {
  const content: EmailContent = {
    title: 'رمز التحقق لطلب استعادة كلمة المرور',
    heading: 'رمز التحقق لطلب استعادة كلمة المرور',
    body: `
      <p>عزيزي المستخدم،</p>
      <p>لقد استلمنا طلبًا لإعادة تعيين كلمة المرور لحسابك في أمكن. للمضي قدمًا، يرجى استخدام رمز التحقق لمرة واحدة (OTP):</p>
      <p><strong>رمز التحقق:</strong> ${otpCode}</p>
      <p><strong>وقت انتهاء الصلاحية:</strong> 60 ثانية</p>
      <p>إذا لم تكن قد طلبت إعادة تعيين كلمة المرور، يرجى تجاهل هذا البريد الإلكتروني. ستبقى كلمة مرورك كما هي.</p>
      <p>إذا كنت بحاجة إلى أي مساعدة، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
      <p>مع أطيب التحيات،</p>
      <p>فريق أمكن</p>
    `,
  };

  return sendEmailAr(email, 'رمز التحقق لطلب استعادة كلمة المرور', content);
};

export const sendCustomerRegistrationEmail = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Welcome to AMKN!',
    heading: 'Welcome to AMKN!',
    body: `Dear ${name}, 
    <p>Thank you for signing up with AMKN! Your account has been successfully created, and you're now ready to explore and connect with expert consultants.</p>
    <p>Once logged in, you can search for consultants, book sessions, and access all available services. If you have any questions or need assistance, feel free to reach out to us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We’re excited to have you onboard and look forward to helping you connect with the right consultant for your needs.</p>
    <p>Best regards,</p>
    Team AMKN`,
  };
  return sendEmail(email, 'Welcome to AMKN!', content);
};
export const sendCustomerRegistrationEmailAr = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'مرحبًا بك في أمكن!',
    heading: 'مرحبًا بك في أمكن!',
    body: `عزيزي ${name}, 
    <p>شكرًا لتسجيلك في أمكن! لقد تم إنشاء حسابك بنجاح، وأنت الآن جاهز لاستكشاف والتواصل مع المستشارين الخبراء.</p>
    <p>بمجرد تسجيل الدخول، يمكنك البحث عن المستشارين، وحجز الجلسات، والوصول إلى جميع الخدمات المتاحة. إذا كان لديك أي أسئلة أو تحتاج إلى مساعدة، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>نحن متحمسون لانضمامك إلينا ونتطلع لمساعدتك في التواصل مع المستشار المناسب لاحتياجاتك.</p>
    <p>مع أطيب التحيات،</p>
    فريق أمكن`,
  };
  return sendEmailAr(email, 'مرحبًا بك في أمكن!', content);
};

export const sendConsultantRegistrationEmail = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Account Registration Confirmation',
    heading: 'Account Registration Confirmation',
    body: `Dear ${name},
    <p>Thank you for registering with AMKN. We have received your account details and they are currently under review by our verification team. 
       Once your account is approved, you will receive a confirmation email.</p>
    <p>Please note that this process may take up to 3-5 business days.</p>
    <p>If you have any questions or require assistance, feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We appreciate your patience and look forward to serving you soon.</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Account Registration Confirmation', content);
};
export const sendConsultantRegistrationEmailAr = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تأكيد تسجيل الحساب',
    heading: 'تأكيد تسجيل الحساب',
    body: `عزيزي ${name},
    <p>شكرًا لتسجيلك في [أمكن]. لقد تلقينا تفاصيل حسابك وهي قيد المراجعة حاليًا من قبل فريق التحقق لدينا.</p>
    <p>بمجرد الموافقة على حسابك، ستتلقى بريدًا إلكترونيًا للتأكيد.</p>
    <p>يرجى ملاحظة أن هذه العملية قد تستغرق من 3-5 أيام عمل.</p>
    <p>إذا كان لديك أي أسئلة أو تحتاج إلى مساعدة، فلا تتردد في الاتصال بنا على<a href="mailto:support@amkn.com">support@amkn.com</a></p>
    <p>نحن نقدر صبرك ونتطلع لخدمتك قريبًا.</p>
    <p>مع مع أطيب التحيات,</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تأكيد تسجيل الحساب', content);
};

export const sendConsultantApproveEmail = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Your Consultant Account has been Approved',
    heading: 'Your Consultant Account has been Approved',
    body: `Dear ${name},
    <p>We are pleased to inform you that your account with AMKN has been successfully approved!</p>
    <p>You are now ready to begin offering your consultation services to our clients.</p>
    <p>If you have any questions or need assistance, our support team is here to help. Feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>Welcome to the AMKN network! We look forward to supporting you as you connect with beneficiaries and offer your expertise.</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Your Consultant Account has been Approved', content);
};
export const sendConsultantApproveEmailAr = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تم الموافقة على حساب المستشار الخاص بك',
    heading: 'تم الموافقة على حساب المستشار الخاص بك',
    body: `عزيزي ${name},
    <p>يسعدنا إبلاغك بأنه تم الموافقة على حسابك مع أمكن بنجاح!</p>
    <p>أنت الآن جاهز لبدء تقديم خدمات الاستشارة لعملائنا.</p>
    <p>إذا كان لديك أي أسئلة أو تحتاج إلى مساعدة، فإن فريق الدعم لدينا هنا للمساعدة. لا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>مرحبًا بك في شبكة أمكن! نتطلع لدعمك أثناء تواصلك مع المستفيدين وتقديم خبرتك.</p>
    <p> مع أطيب التحيات,</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تم الموافقة على حساب المستشار الخاص بك', content);
};

export const sendConsultantRejectEmail = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Your Consultant Account Application has been Rejected',
    heading: 'Consultant Account Application Rejected',
    body: `Dear ${name},
    <p>We regret to inform you that your consultant account application with AMKN has not been approved at this time.</p>
    <p>Our team carefully reviewed your application, and unfortunately, it did not meet the required criteria.</p>
    <p>If you believe this decision was made in error or you would like further clarification, please contact our support team at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We appreciate your interest in joining the AMKN network and encourage you to reapply in the future after addressing the noted concerns.</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Your Consultant Account Application has been Rejected', content);
};

export const sendConsultantRejectEmailAr = async (email: string, name: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تم رفض طلب حساب المستشار الخاص بك',
    heading: 'تم رفض طلب حساب المستشار الخاص بك',
    body: `عزيزي ${name},
    <p>نأسف لإبلاغك بأنه لم تتم الموافقة على طلب حساب المستشار الخاص بك في أمكن في الوقت الحالي.</p>
    <p>لقد قام فريقنا بمراجعة طلبك بعناية، وللأسف لم يستوفِ المعايير المطلوبة.</p>
    <p>إذا كنت تعتقد أن هذا القرار تم اتخاذه عن طريق الخطأ أو كنت بحاجة إلى مزيد من التوضيح، يرجى التواصل مع فريق الدعم لدينا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>نقدّر اهتمامك بالانضمام إلى شبكة أمكن، ونشجعك على التقديم مرة أخرى في المستقبل بعد معالجة الملاحظات المطلوبة.</p>
    <p>مع أطيب التحيات,</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تم رفض طلب حساب المستشار الخاص بك', content);
};

export const sendConsultantNewBookingEmail = async (email: string, name: string, customername: string, sessionTime: string, sessionsType: string): Promise<string> => {
  const content: EmailContent = {
    title: 'New Booking Received',
    heading: 'New Booking Received',
    body: `Dear ${name},
    <p>You have received a new booking for a consultation session.</p>  
    <p><strong>Booking Details:</strong></p>
    <ul>
        <li><strong>Consultee Name:</strong> ${customername}</li>
        <li><strong>Date & Time:</strong> ${sessionTime}</li>
        <li><strong>Session Type:</strong> ${sessionsType}</li>
    </ul>
    <p>Please make sure to log in to your account to review the booking details and prepare for the session.</p>
    <p>If you need any assistance or have any questions, feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We wish you a productive session!</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'New Booking Received', content);
};
export const sendConsultantNewBookingEmailAr = async (email: string, name: string, customername: string, sessionTime: string, sessionsType: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تم استلام حجز جديد!',
    heading: 'تم استلام حجز جديد!',
    body: `عزيزي ${name},
    <p>لقد استلمت حجزًا جديدًا لجلسة استشارة.</p>  
    <p><strong>تفاصيل الحجز:</strong></p>
    <ul>
        <li><strong>اسم المستشار:</strong> ${customername}</li>
        <li><strong>التاريخ والوقت:</strong> ${sessionTime}</li>
        <li><strong>نوع الجلسة:</strong> ${sessionsType}</li>
    </ul>
    <p>يرجى التأكد من تسجيل الدخول إلى حسابك لمراجعة تفاصيل الحجز والاستعداد للجلسة.</p>
    <p>إذا كنت بحاجة إلى أي مساعدة أو كان لديك أي أسئلة، فلا تتردد في التواصل معنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>نتمنى لك جلسة مثمرة!</p>
    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تم استلام حجز جديد!', content);
};

export const sendCustomerNewBookingEmail = async (email: string, name: string, consultantname: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Your Booking is Confirmed',
    heading: 'Your Booking is Confirmed',
    body: `Dear ${name},
    <p>We’re pleased to inform you that your consultation session with <strong>${consultantname}</strong> has been successfully booked.</p>
    <p><strong>Booking Details:</strong></p>
    <ul>
        <li><strong>Consultant Name:</strong> ${consultantname}</li>
        <li><strong>Date & Time:</strong> ${sessionTime}</li>
    </ul>      
    <p>Please ensure you’re available at the scheduled time and log in to your account to join the session. If you need to reschedule or have any questions, feel free to reach out to us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We look forward to supporting your consultation!</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Your Booking is Confirmed', content);
};

export const sendCustomerNewBookingEmailAr = async (email: string, name: string, consultantname: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تم تأكيد حجزك!',
    heading: 'تم تأكيد حجزك!',
    body: `عزيزي ${name},
    <p>يسعدنا أن نعلمك أن جلسة الاستشارة الخاصة بك مع <strong>${consultantname}</strong> قد تم حجزها بنجاح.</p>
    <p>يسعدنا إبلاغك بأن جلسة الاستشارة الخاصة بك مع  <strong>${consultantname}</strong> قد تم حجزها بنجاح.</p>
    <p><strong>تفاصيل الحجز:</strong></p>
    <ul>
        <li><strong>اسم المستشار:</strong> ${consultantname}</li>
        <li><strong>التاريخ والوقت:</strong> ${sessionTime}</li>
    </ul>      
    <p>يرجى التأكد من تواجدك في الوقت المحدد وتسجيل الدخول إلى حسابك للانضمام إلى الجلسة. إذا كنت بحاجة إلى إعادة جدولة أو لديك أي أسئلة، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>نتطلع لدعم استشارتك!</p>
    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تم تأكيد حجزك!', content);
};

export const sendConsultantCancelBookingEmail = async (email: string, name: string, customername: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Booking Cancellation Notification',
    heading: 'Booking Cancellation Notification',
    body: `Dear ${name},
    <p>We regret to inform you that the consultee <strong>${customername}</strong> has canceled their upcoming consultation session scheduled for <strong>${sessionTime}</strong></p>
    <p><strong>Booking Details:</strong></p>
    <ul>
      <li><strong>Consultee Name:</strong> ${customername}</li>
      <li><strong>Original Session Date & Time:</strong> ${sessionTime}</li>
    </ul>
    <p>If you have any questions or require further assistance, please feel free to reach out to us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>We appreciate your understanding and look forward to assisting you with future bookings.</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Booking Cancellation Notification', content);
};
export const sendConsultantCancelBookingEmailAr = async (email: string, name: string, customername: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'إشعار إلغاء الحجز',
    heading: 'إشعار إلغاء الحجز',
    body: `عزيزي ${name},
    <p>نأسف لإبلاغك بأن المستشار، <strong>${customername}</strong>، قد ألغى جلسة الاستشارة القادمة المقررة بتاريخ <strong>${sessionTime}</strong></p>
    <p><strong>تفاصيل الحجز:</strong></p>
    <ul>
      <li><strong>اسم المستشار:</strong> ${customername}</li>
      <li><strong>تاريخ ووقت الجلسة الأصلية:</strong> ${sessionTime}</li>
    </ul>
    <p>إذا كان لديك أي أسئلة أو تحتاج إلى مزيد من المساعدة، فلا تتردد في التواصل معنا على<a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>نحن نقدر تفهمك ونتطلع لمساعدتك في الحجوزات المستقبلية.</p>
    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'إشعار إلغاء الحجز', content);
};

export const sendCustomerCancelBookingEmail = async (email: string, name: string, consultantname: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Booking Cancellation Notification',
    heading: 'Booking Cancellation Notification',
    body: `Dear ${name},
    <p>We regret to inform you that your consultation session with <strong>${consultantname}</strong> scheduled for <strong>${sessionTime} has been canceled.</p>
    <p><strong>Booking Details:</strong></p>
    <ul>
        <li><strong>Consultant Name:</strong> ${consultantname}</li>
        <li><strong>Original Date & Time:</strong> ${sessionTime}</li>
    </ul>      
    <p>As a result of the cancellation, your consultation fee will be refunded to the payment method used for the booking. The refund process may take <strong>5-7 business days</strong> to reflect in your account.</p>
    <p>We apologize for any inconvenience caused. You can reschedule the session or explore other available consultants by logging into your account.</p>
    <p>If you have any questions or need further assistance, please feel free to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>

    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Booking Cancellation Notification', content);
};

export const sendCustomerCancelBookingEmailAr = async (email: string, name: string, consultantname: string, sessionTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'إشعار إلغاء الحجز',
    heading: 'إشعار إلغاء الحجز',
    body: `عزيزي ${name},
    <p>يؤسفنا إبلاغك بأن جلسة الاستشارة الخاصة بك مع <strong>${consultantname}</strong> المقررة في <strong>${sessionTime}، قد تم إلغاؤها.</p>
    <p><strong>تفاصيل الحجز:</strong></p>
    <ul>
        <li><strong>اسم المستشار:</strong> ${consultantname}</li>
        <li><strong>التاريخ والوقت الأصلي:</strong> ${sessionTime}</li>
    </ul>      
    <p>نتيجة للإلغاء، سيتم استرداد رسوم الاستشارة الخاصة بك إلى وسيلة الدفع المستخدمة في الحجز. قد تستغرق عملية الاسترداد 5-7 أيام عمل لتظهر في حسابك.</p>
    <p>نعتذر عن أي إزعاج قد تسببت به هذه المسألة. يمكنك إعادة جدولة الجلسة أو استكشاف مستشارين آخرين متاحين من خلال تسجيل الدخول إلى حسابك.</p>
    <p>إذا كان لديك أي أسئلة أو تحتاج إلى المزيد من المساعدة، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>

    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'إشعار إلغاء الحجز', content);
};

export const sendConsultantRescheduleBookingEmail = async (
  email: string,
  name: string,
  customername: string,
  prevSessionTime: string,
  newSessionTime: string,
  sessionsType: string,
): Promise<string> => {
  const content: EmailContent = {
    title: 'Booking Rescheduled Notification',
    heading: 'Booking Rescheduled Notification',
    body: `Dear ${name},
    <p>We would like to inform you that the consultee, <strong>${customername}</strong>, has rescheduled their upcoming consultation session. Below are the updated details for your reference:</p>
    <p><strong>Original Booking Details:</strong></p>
    <ul>
        <li><strong>Consultee Name:</strong> ${customername} </li>
        <li><strong>Original Date & Time:</strong> ${prevSessionTime}</li>
    </ul>
    <p><strong>New Booking Details:</strong></p>
    <ul>
        <li><strong>New Date & Time:</strong> ${newSessionTime}</li>
        <li><strong>Session Type:</strong> ${sessionsType}</li>
    </ul>
    <p>Please make sure to log in to your account to review the updated booking details. If you have any questions or need assistance, feel free to reach out to us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>Thank you for your flexibility, and we wish you a productive session!</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Booking Rescheduled Notification', content);
};

export const sendConsultantRescheduleBookingEmailAr = async (
  email: string,
  name: string,
  customername: string,
  prevSessionTime: string,
  newSessionTime: string,
  sessionsType: string,
): Promise<string> => {
  const content: EmailContent = {
    title: 'إشعار إعادة جدولة الحجز',
    heading: 'إشعار إعادة جدولة الحجز',
    body: `عزيزي ${name},
    <p>نود إبلاغك بأن المستشار<strong>${customername}</strong> قد أعاد جدولة جلسة الاستشارة القادمة. فيما يلي التفاصيل المحدثة للرجوع إليها:</p>
    <p><strong>تفاصيل الحجز الأصلية:</strong></p>
    <ul>
        <li><strong>اسم المستشار:</strong> ${customername} </li>
        <li><strong>التاريخ والوقت الأصلي:</strong> ${prevSessionTime}</li>
    </ul>
    <p><strong>تفاصيل الحجز الجديدة:</strong></p>
    <ul>
        <li><strong>التاريخ والوقت الجديد:</strong> ${newSessionTime}</li>
        <li><strong>نوع الجلسة:</strong> ${sessionsType}</li>
    </ul>
    <p>يرجى التأكد من تسجيل الدخول إلى حسابك لمراجعة تفاصيل الحجز المحدثة. إذا كان لديك أي أسئلة أو تحتاج إلى مساعدة، فلا تتردد في التواصل معنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>شكرًا لمرونتك، ونتمنى لك جلسة مثمرة!</p>
    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'إشعار إعادة جدولة الحجز', content);
};

export const sendConsultantWalletWitdrawEmail = async (email: string, name: string, amount: string, withDrawTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'Withdrawal Request Processed',
    heading: 'Withdrawal Request Processed',
    body: `Dear ${name},
    <p>We are pleased to inform you that your withdrawal request has been successfully processed.</p>
    <p>The requested amount of <strong>${amount}</strong> has been transferred to your designated account.</p>
    <p><strong>Withdrawal Details:</strong></p>
    <ul>
        <li><strong>Requested Amount:</strong> ${amount}</li>
        <li><strong>Withdrawal Date:</strong> ${withDrawTime}</li>
    </ul>
    <p>Please allow <strong>1-2 business days</strong> for the funds to appear in your account.</p>
    <p>If you have any questions or encounter any issues, don’t hesitate to contact us at <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>Thank you for working with AMKN, and we look forward to continuing our partnership.</p>
    <p>Best regards,</p>
    <p>Team AMKN</p>`,
  };
  return sendEmail(email, 'Withdrawal Request Processed', content);
};

export const sendConsultantWalletWitdrawEmailAr = async (email: string, name: string, amount: string, withDrawTime: string): Promise<string> => {
  const content: EmailContent = {
    title: 'تم معالجة طلب السحب',
    heading: 'تم معالجة طلب السحب',
    body: `عزيزي ${name},
    <p>يسعدنا إبلاغك بأنه تم معالجة طلب السحب الخاص بك بنجاح.</p>
    <p>تم تحويل المبلغ المطلوب والبالغ <strong>${amount}</strong> إلى حسابك المحدد.</p>
    <p><strong>تفاصيل السحب:</strong></p>
    <ul>
        <li><strong>المبلغ المطلوب:</strong> ${amount}</li>
        <li><strong>تاريخ السحب:</strong> ${withDrawTime}</li>
    </ul>
    <p>يرجى السماح بـ <strong>1-2 يوم عمل</strong> حتى يظهر المبلغ في حسابك.</p>
    <p>إذا كان لديك أي أسئلة أو واجهت أي مشاكل، فلا تتردد في الاتصال بنا على <a href="mailto:support@amkn.com">support@amkn.com</a>.</p>
    <p>شكرًا لك على العمل مع أمكن، ونتطلع إلى استمرار شراكتنا.</p>
    <p>مع أطيب التحيات،</p>
    <p>فريق أمكن</p>`,
  };
  return sendEmailAr(email, 'تم معالجة طلب السحب', content);
};

export default {
  sendRegistrationOtpViaEmail,
  sendRegistrationOtpViaEmailAr,
  sendPasswordOtpViaEmail,
  sendPasswordOtpViaEmailAr,
  sendCustomerRegistrationEmail,
  sendCustomerRegistrationEmailAr,
  sendConsultantRegistrationEmail,
  sendConsultantRegistrationEmailAr,
  sendConsultantApproveEmail,
  sendConsultantApproveEmailAr,
  sendCustomerNewBookingEmail,
  sendCustomerNewBookingEmailAr,
  sendConsultantCancelBookingEmail,
  sendConsultantCancelBookingEmailAr,
  sendCustomerCancelBookingEmail,
  sendCustomerCancelBookingEmailAr,
  sendConsultantRescheduleBookingEmail,
  sendConsultantRescheduleBookingEmailAr,
};

// export const testEmail = async () => {
//   const testEmail = 'iamranawaqas100@gmail.com';
//   const testSubject = 'Test Email';
//   const testContent = '<p>This is a test email sent via Microsoft Graph API.</p>';

//   try {
//     const response = await sendEmailAr(testEmail, testSubject, testContent);
//     console.log('Test email sent successfully:', response);
//   } catch (error: any) {
//     console.error('Test email failed:', error.message);
//   }
// };
