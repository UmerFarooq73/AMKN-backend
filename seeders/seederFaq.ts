import { FAQ } from '../src/models/faq';
import { Role } from '../src/models/role';

export async function seedFAQs(): Promise<void> {
  try {
    const customerRole = await Role.findOne({ where: { title: 'customer' } });
    const consultantRole = await Role.findOne({ where: { title: 'consultant' } });

    if (!customerRole || !consultantRole) {
      throw new Error('Roles not found. Please seed roles before seeding FAQs.');
    }

    const faqs = [
      {
        question: 'How do I book a consultation session?',
        questionAr: 'كيف أقوم بحجز جلسة استشارية؟',
        answer:
          'Go to the Home screen, search for and select your preferred consultant. Tap Book Consultation, choose a date and time slot, complete the payment, and finalize your booking.',
        answerAr: 'اذهب إلى الشاشة الرئيسية، وابحث عن المستشار المفضل لديك واختره. اضغط على "حجز الاستشارة"، اختر التاريخ والوقت المناسبين، أكمل عملية الدفع وأكّد الحجز.',
        roleId: customerRole.roleId,
      },
      {
        question: 'Can I reschedule or cancel a booked session?',
        questionAr: 'هل يمكنني إعادة جدولة الجلسة أو إلغاؤها بعد الحجز؟',
        answer:
          'Yes, you can reschedule or cancel up to 12 hours before the session. Go to the Consultation menu from the bottom navigation, select the booking, open the details screen, and choose Reschedule or Cancel.',
        answerAr:
          'نعم، يمكنك إعادة الجدولة أو الإلغاء قبل موعد الجلسة بـ 12 ساعة. انتقل إلى قائمة الاستشارات من شريط التنقل السفلي، اختر الحجز، وافتح تفاصيل الجلسة، ثم اختر إعادة الجدولة أو الإلغاء.',
        roleId: customerRole.roleId,
      },
      {
        question: 'How do I join a consultation session?',
        questionAr: 'كيف أنضم إلى جلسة الاستشارة؟',
        answer:
          "When it's time for your session, go to Consultation from the bottom navigation menu, locate the scheduled consultation under the Upcoming tab, and tap Join to start the video call with your consultant.",
        answerAr:
          'عندما يحين وقت الجلسة، انتقل إلى قسم "الاستشارات" من شريط التنقل السفلي، وابحث عن الجلسة المجدولة ضمن تبويب "القادمة"، ثم اضغط على "انضمام" لبدء الاتصال المرئي مع المستشار.',
        roleId: customerRole.roleId,
      },
      {
        question: 'What happens if my consultant is late?',
        questionAr: 'ماذا يحدث إذا تأخر المستشار عن الموعد؟',
        answer:
          'Consultants are encouraged to join on time. If they are delayed, please wait a few minutes. You can contact support if the consultant does not join within 15 minutes.',
        answerAr: 'يُنصح المستشارون بالانضمام في الوقت المحدد. إذا حدث تأخير، يرجى الانتظار بضع دقائق. يمكنك التواصل مع الدعم إذا لم ينضم المستشار خلال 15 دقيقة.',
        roleId: customerRole.roleId,
      },
      {
        question: 'Are consultation fees refundable?',
        questionAr: 'هل يمكن استرداد رسوم الاستشارة؟',
        answer: 'If a session is canceled according to our policy, you may be eligible for a refund. Please refer to our Refund Policy under Company Policies.',
        answerAr: 'إذا تم إلغاء الجلسة وفقًا لسياستنا، فقد تكون مؤهلاً لاسترداد الرسوم. يرجى الرجوع إلى سياسة الاسترداد ضمن سياسات الشركة.',
        roleId: customerRole.roleId,
      },

      // Consultant FAQs
      {
        question: 'How do I receive a consultation booking?',
        questionAr: 'كيف أتلقى حجز استشارة؟',
        answer:
          'New consultation bookings are automatically listed on your Home screen under the Upcoming tab. Go to Home from the bottom navigation to view new requests. You will also receive a push notification for each new booking.',
        answerAr:
          'تُعرض الحجوزات الجديدة تلقائيًا في شاشة الرئيسية ضمن تبويب "القادمة". انتقل إلى "الرئيسية" من شريط التنقل السفلي للاطلاع على الطلبات الجديدة. ستتلقى أيضًا إشعارًا لكل حجز جديد.',
        roleId: consultantRole.roleId,
      },
      {
        question: 'What should I do if I cannot attend a session?',
        questionAr: 'ماذا أفعل إذا لم أتمكن من حضور الجلسة؟',
        answer:
          'If you need to cancel a session, go to the booking details and select Cancel. Cancellations must be made within a certain time frame, and the consultee will be notified.',
        answerAr: 'إذا كنت بحاجة إلى إلغاء الجلسة، انتقل إلى تفاصيل الحجز واختر "إلغاء". يجب إجراء الإلغاءات ضمن إطار زمني محدد، وسيتم إعلام المستشير بذلك.',
        roleId: consultantRole.roleId,
      },
      {
        question: 'How do I join a consultation session?',
        questionAr: 'كيف أنضم إلى جلسة الاستشارة؟',
        answer: 'Navigate to the Upcoming Consultations tab, locate the scheduled consultation, and tap Join to start the call with the consultee at the scheduled time.',
        answerAr: 'انتقل إلى تبويب الاستشارات القادمة، وابحث عن الجلسة المجدولة، واضغط على "انضمام" لبدء المكالمة مع المستشير في الوقت المحدد.',
        roleId: consultantRole.roleId,
      },
      {
        question: 'How is my consultation fee processed?',
        questionAr: 'كيف تتم معالجة رسوم الاستشارة الخاصة بي؟',
        answer: 'Fees are collected from the consultee and credited to your virtual wallet. You can request a withdrawal from the Wallet screen.',
        answerAr: 'تُجمع الرسوم من المستشير وتُودع في محفظتك الإلكترونية. يمكنك طلب سحب المبلغ من شاشة المحفظة.',
        roleId: consultantRole.roleId,
      },
      {
        question: 'What happens if a consultee cancels or reschedules a session?',
        questionAr: 'ماذا يحدث إذا قام المستشير بإلغاء أو إعادة جدولة الجلسة؟',
        answer:
          'You’ll be notified if a consultee cancels or reschedules a session. Consultee cancellations and reschedules must be made within the period specified by our company policy.',
        answerAr:
          'سوف تتلقى إشعارًا في حال إلغاء المستشير للجلسة أو إعادة جدولتها. يجب إجراء الإلغاءات وإعادة الجدولة من قبل المستشير وفقًا للإطار الزمني الذي تحدده سياسة الشركة.',
        roleId: consultantRole.roleId,
      },
    ];

    for (const faq of faqs) {
      const existingFAQ = await FAQ.findOne({
        where: { question: faq.question, roleId: faq.roleId },
      });
      if (!existingFAQ) {
        await FAQ.create(faq);
      }
    }

    console.log('FAQs seeded successfully. ✅');
  } catch (error) {
    console.error('Error seeding FAQs:', error);
  }
}
