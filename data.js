/* Breya prototype: sample data only. No real messages, people or numbers. */
window.BREYA_DATA = (() => {
  const companies = {
    btl: { id: 'btl', name: 'BTL Promotion', short: 'BTL', color: '#EDAB34', mailbox: "BTL Promotion's mailbox", ar: 'بي تي إل' },
    okz: { id: 'okz', name: 'Okazzi', short: 'Okazzi', color: '#C972C7', mailbox: "Okazzi's mailbox", ar: 'أوكازي' },
    san: { id: 'san', name: 'Sanadeeg', short: 'Sanadeeg', color: '#00C4B4', mailbox: "Sanadeeg's mailbox", ar: 'صناديق' }
  };

  /* The items Breya marks urgent, ranked by deadline inside each company. */
  const hero = [
    { id: 'u1', co: 'btl', ch: 'email', urgent: true, rank: 1, mins: 38, from: 'Layla Haddad', org: 'Northwind Events', gender: 'f',
      title: 'Revised quote for the Northwind launch',
      need: 'Layla needs the revised quote for the Northwind launch today.',
      need_ar: 'ليلى حداد تحتاج عرض السعر المعدل لإطلاق نورثويند اليوم.',
      why: 'Deadline today · key client',
      body: 'Hi Ahmad, our CEO signs off the launch budget tomorrow morning. Could you send the revised quote today, with the smaller LED wall we discussed? Thanks, Layla',
      draft: 'Dear Layla, thank you for your patience. The revised quote is attached, with the smaller LED wall as discussed. The new total is AED 184,500. Happy to walk you through it this afternoon. Best regards, Ahmad',
      phone: '+971 50 236 4410' },
    { id: 'u2', co: 'btl', ch: 'wa', urgent: true, rank: 2, mins: 22, from: 'Karim Aziz', org: 'Production, BTL Promotion', gender: 'm',
      title: "Second truck for Saturday's activation",
      need: "Karim needs your OK to book a second truck for Saturday's mall activation.",
      need_ar: 'كريم يحتاج موافقتك لحجز شاحنة ثانية لفعالية المول يوم السبت.',
      why: 'Event in 2 days',
      body: "Boss, the stage doesn't fit in one truck. A second truck is AED 3,800. Shall I book it today?",
      draft: 'Yes Karim, book the second truck today and send me the invoice.',
      phone: '+971 52 771 0934' },
    { id: 'u3', co: 'btl', ch: 'call', urgent: true, rank: 3, mins: 64, from: 'Omar Khalil', org: 'Horizon Pavilion', gender: 'm',
      title: 'Expo booth budget',
      need: 'Omar Khalil asked you to call him today about the Expo booth budget.',
      need_ar: 'عمر خليل طلب أن تتصل به اليوم بخصوص ميزانية جناح المعرض.',
      why: 'Asked twice · budget decision',
      last: 'Last week he approved the booth design and asked to cut the budget by 10%.',
      phone: '+971 50 418 2290' },
    { id: 'u4', co: 'btl', ch: 'email', urgent: true, rank: 4, mins: 95, from: 'Finance team', org: 'BTL Promotion', gender: 'n',
      title: 'Venue deposit to approve',
      need: 'Finance needs your approval for the AED 60,000 venue deposit to hold the gala date.',
      need_ar: 'المالية تحتاج موافقتك على عربون القاعة بقيمة ستين ألف درهم لحجز موعد الحفل.',
      why: 'Money · deadline today',
      body: 'Dear Ahmad, the venue will release our gala date tonight unless the AED 60,000 deposit is paid. Please approve the transfer. Finance',
      draft: 'Approved. Please pay the deposit today and send me the confirmation. Ahmad' },
    { id: 'u5', co: 'btl', ch: 'missed', urgent: true, rank: 5, mins: 12, from: 'Sara Mansour', org: 'Bloom Cosmetics', gender: 'f',
      title: 'Missed call, twice',
      need: 'Sara Mansour called you twice in the last hour.',
      need_ar: 'سارة منصور اتصلت بك مرتين خلال الساعة الماضية.',
      why: 'Key client · called twice',
      last: 'Her last email asked to move the product launch shoot to next week.',
      phone: '+971 55 203 7714' },
    { id: 'u6', co: 'btl', ch: 'wa', urgent: true, rank: 6, mins: 51, from: 'Rami Jaber', org: 'Account director, BTL Promotion', gender: 'm',
      title: 'Activation venue change',
      need: 'Rami needs your OK on AED 22,000 extra to move the activation to Dubai Mall.',
      need_ar: 'رامي يحتاج موافقتك على اثنين وعشرين ألف درهم إضافية لنقل الفعالية إلى دبي مول.',
      why: 'Money · client waiting',
      body: "The client wants Dubai Mall instead of the original mall. Extra cost is AED 22,000 and they'll cover half. OK to confirm?",
      draft: 'OK, confirm it, as long as the client agrees in writing to cover half.',
      phone: '+971 50 990 1257' },
    { id: 'u7', co: 'btl', ch: 'email', urgent: true, rank: 7, mins: 140, from: 'Hadi Saab', org: 'Legal counsel', gender: 'm',
      title: 'Ramadan campaign contract',
      need: 'The Ramadan campaign contract needs your signature by tomorrow.',
      need_ar: 'عقد حملة رمضان يحتاج توقيعك قبل الغد.',
      why: 'Contract · due tomorrow',
      body: 'Ahmad, the final contract is ready. The client asked for two changes: payment in 45 days instead of 30, and a cap on late penalties. I recommend we accept. Please sign by tomorrow.',
      draft: 'Thanks Hadi. I accept both changes. Please send it for e-signature today.',
      phone: '+971 50 377 6021' },

    { id: 'u8', co: 'okz', ch: 'email', urgent: true, rank: 1, mins: 75, from: 'Lumen Home Co.', org: 'Supplier', gender: 'n',
      title: 'Shipment delayed 9 days',
      need: 'Your supplier delayed 2,400 units by 9 days. Accept the new date, or pay AED 18,000 for air freight?',
      need_ar: 'المورد أخّر ألفين وأربعمئة قطعة تسعة أيام. نقبل الموعد الجديد أم ندفع ثمانية عشر ألف درهم للشحن الجوي؟',
      why: 'Stock runs out in 6 days',
      body: 'Dear Mr Ahmad, because of port congestion your order of 2,400 units will ship 9 days late. We can switch to air freight for an extra AED 18,000. Please advise.',
      draft: 'Thank you for letting us know. Please switch to air freight and send the new arrival date today. We will cover the AED 18,000.' },
    { id: 'u9', co: 'okz', ch: 'wa', urgent: true, rank: 2, mins: 30, from: 'Noura Al Ali', org: 'Operations, Okazzi', gender: 'f', lang: 'ar',
      title: 'Supplier advance payment',
      need: 'Noura asks, in Arabic, whether to approve the 30% advance payment the supplier wants before shipping.',
      need_ar: 'نورة تسأل هل نوافق على دفعة مقدمة ثلاثين بالمئة يطلبها المورد قبل الشحن.',
      why: 'Money · supplier waiting',
      body: 'أستاذ أحمد، المورد يطلب دفعة مقدمة ٣٠٪ قبل الشحن. نوافق؟',
      draft: 'نعم، وافقي على الدفعة بشرط أن يؤكد المورد موعد الشحن كتابياً.',
      draft_lang: 'ar',
      draft_en: 'Yes, approve the payment, as long as the supplier confirms the shipping date in writing.',
      phone: '+971 56 802 4471' },
    { id: 'u10', co: 'okz', ch: 'call', urgent: true, rank: 3, mins: 110, from: 'Hassan Qasem', org: 'Marketplace partner', gender: 'm',
      title: 'Listing fees before the weekend campaign',
      need: 'Hassan wants to agree listing fees before the weekend campaign. Call him back today.',
      need_ar: 'حسن يريد الاتفاق على رسوم العرض قبل حملة نهاية الأسبوع. اتصل به اليوم.',
      why: 'Campaign starts Thursday',
      last: 'He offered 8% on electronics. Your team asked for 6%.',
      phone: '+971 52 660 1185' },
    { id: 'u11', co: 'okz', ch: 'email', urgent: true, rank: 4, mins: 160, from: 'Customer care', org: 'Okazzi', gender: 'n',
      title: 'Complaint escalated',
      need: 'A customer with 14 damaged orders is posting about it publicly. Customer care wants your OK on a full refund.',
      need_ar: 'عميل وصلته أربع عشرة طلبية تالفة ويكتب عن ذلك علناً. خدمة العملاء تريد موافقتك على استرداد كامل.',
      why: 'Reputation · followed up 4 times',
      body: 'The customer has followed up 4 times and is now posting on social media. The refund is AED 3,150. Approve a full refund plus a 15% voucher?',
      draft: "Approve the full refund and the 15% voucher. Call the customer today, apologise, and tell me when it's done." },

    { id: 'u12', co: 'san', ch: 'email', urgent: true, rank: 1, mins: 58, from: 'Maya Kanaan', org: 'Corporate client', gender: 'f',
      title: '1,200 year-end gift boxes',
      need: 'A corporate client wants to confirm 1,200 branded gift boxes for delivery by 18 December.',
      need_ar: 'عميل شركات يريد تأكيد ألف ومئتي صندوق هدايا للتسليم قبل الثامن عشر من ديسمبر.',
      why: 'Large order · deadline',
      body: 'Hello, we would like to confirm 1,200 boxes with our logo, delivered by 18 December. Can you commit to the date?',
      draft: 'Thank you for your order. We confirm 1,200 branded boxes, delivered by 18 December. Our sales team will send the proforma invoice today.',
      phone: '+971 50 145 8826' },
    { id: 'u13', co: 'san', ch: 'wa', urgent: true, rank: 2, mins: 44, from: 'Imran Sheikh', org: 'Factory supervisor, Sanadeeg', gender: 'm',
      title: 'Weekend overtime',
      need: 'A printing machine is down and 300 boxes are behind. Imran asks you to approve weekend overtime.',
      need_ar: 'آلة طباعة متوقفة وثلاثمئة صندوق متأخرة. عمران يطلب الموافقة على عمل إضافي في عطلة نهاية الأسبوع.',
      why: 'Production delay',
      body: 'Sir, the printing machine is down since morning. The technician comes tomorrow. We are 300 boxes behind. Approve overtime on Saturday?',
      draft: "Approved. Run the Saturday shift and send me an update after the technician's visit.",
      phone: '+971 55 931 2208' },
    { id: 'u14', co: 'san', ch: 'missed', urgent: true, rank: 3, mins: 18, from: 'Dana Al Masri', org: 'Sales, Sanadeeg', gender: 'f',
      title: 'Hotel group tender',
      need: 'Dana called about the hotel group tender, which closes today.',
      need_ar: 'دانة اتصلت بخصوص مناقصة مجموعة الفنادق التي تغلق اليوم.',
      why: 'Tender closes today',
      last: 'She needs your final price for 5,000 welcome boxes.',
      phone: '+971 56 114 9032' },

    /* Not urgent, but drafted and waiting for his approval. */
    { id: 'n1', co: 'btl', ch: 'email', mins: 185, from: 'Huda Nasser', org: 'Creative lead, BTL Promotion', gender: 'f',
      title: 'Teaser video, final cut',
      need: 'Huda wants your feedback on the teaser video by tomorrow.',
      body: 'Ahmad, the final cut of the teaser is ready (45 seconds). Can you check it before we send it to the client tomorrow?',
      draft: 'Looks great, Huda. Please cut 3 seconds from the ending and send it to the client.' },
    { id: 'n2', co: 'okz', ch: 'email', mins: 230, from: 'Marketplace team', org: 'Okazzi', gender: 'n',
      title: 'Weekend campaign banner',
      need: 'The marketplace team needs a go-ahead on the weekend campaign banner.',
      body: 'Attached is the final banner for the weekend campaign. Can we go live on Thursday at 9 am?',
      draft: 'Approved. Go live on Thursday at 9 am.' },
    { id: 'n3', co: 'san', ch: 'email', mins: 260, from: 'Quality control', org: 'Sanadeeg', gender: 'n',
      title: 'Sample photos for the bank order',
      need: 'Quality control sent sample photos for the bank order and needs your OK to start production.',
      body: 'The samples for the bank order passed inspection. Photos attached. OK to start production?',
      draft: 'Approved. Start production of the bank order.' }
  ];

  const gen = {
    btl: {
      people: [['Mariam Saleh', 'Account manager'], ['Karim Aziz', 'Production'], ['Rami Jaber', 'Account director'], ['Finance team', 'BTL Promotion'],
        ['Huda Nasser', 'Creative lead'], ['Yousef Darwish', 'Events supplier'], ['Tariq Hamdan', 'Retail client'], ['Lina Farouk', 'HR'], ['Layla Haddad', 'Northwind Events']],
      subjects: ['Moodboard for the Ramadan activation', 'Crew list for Saturday', 'Stage design, version 3', 'Invoice 2291 from the LED supplier',
        "Photos from yesterday's activation", 'Hostess casting shortlist', 'Venue options for the March gala', 'Weekly production report',
        'Brand guidelines from the client', 'Timesheets to approve', 'Insurance certificate for the stand', 'Feedback on the teaser video']
    },
    okz: {
      people: [['Noura Al Ali', 'Operations'], ['Lumen Home Co.', 'Supplier'], ['Customer care', 'Okazzi'], ['Marketplace team', 'Okazzi'],
        ['Faris Odeh', 'Logistics'], ['Hassan Qasem', 'Marketplace partner'], ['Reem Haddad', 'Buying']],
      subjects: ['Restock request: kitchen range', 'Photos for 40 new listings', 'Daily sales report', 'Return request 4471',
        'Price change from the supplier', 'Courier performance this week', 'Customer review summary', 'Warehouse count', 'New supplier catalogue']
    },
    san: {
      people: [['Imran Sheikh', 'Factory supervisor'], ['Dana Al Masri', 'Sales'], ['Quality control', 'Sanadeeg'], ['Maya Kanaan', 'Corporate client'],
        ['Ali Rahman', 'Procurement'], ['Jana Itani', 'Design']],
      subjects: ['Artwork approval: hotel welcome boxes', 'Quote for rigid box material', 'Delivery schedule next week', 'Sample photos for the bank order',
        'Production report', 'New enquiry from a florist chain', 'Machine maintenance plan', 'Order 1180 packed and ready']
    }
  };

  const PHR = {
    needs: ['{first} asks for your approval.', '{first} wants your feedback by tomorrow.', '{first} needs a yes or no this week.',
      'FYI from {first}, with one question for you.', '{first} asks if you can join a 15-minute call.'],
    waiting: ['Waiting for {first} to reply.', 'You asked {first} for the final numbers.', 'Waiting for the signed copy from {first}.',
      "Breya follows up tomorrow if {first} doesn't reply."],
    done: ['You replied this morning.', 'Approved by you.', 'Handled by Breya: filed, no reply needed.', 'You forwarded it to the team.'],
    call: { needs: '{first} asked for a quick call this week.', waiting: 'Waiting for {first} to call back.', done: 'You called {first} back.' },
    missed: { needs: 'Missed call from {first}.', waiting: 'You left {first} a message.', done: 'You called {first} back.' }
  };

  let seed = 20261210;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(r() * a.length)];
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
  const phone = () => '+971 5' + pick(['0', '2', '5', '6']) + ' ' + String(100 + Math.floor(r() * 899)) + ' ' + String(1000 + Math.floor(r() * 8999));

  const items = hero.map(h => ({ status: 'needs', urgent: false, ...h }));
  const plan = [['needs', 23], ['waiting', 35], ['done', 43]];
  let n = 0;
  for (const [status, count] of plan) {
    for (let k = 0; k < count; k++) {
      const roll = r();
      const co = roll < 0.45 ? 'btl' : roll < 0.75 ? 'okz' : 'san';
      const [from, org] = pick(gen[co].people);
      const title = pick(gen[co].subjects);
      const c = r();
      const ch = c < 0.56 ? 'email' : c < 0.9 ? 'wa' : c < 0.95 ? 'call' : 'missed';
      const first = from.split(' ')[0];
      const need = fill(ch === 'call' || ch === 'missed' ? PHR[ch][status] : pick(PHR[status]), { first });
      const mins = status === 'needs' ? 25 + Math.floor(r() * 420) : status === 'waiting' ? 90 + Math.floor(r() * 900) : 15 + Math.floor(r() * 640);
      items.push({ id: 'g' + (++n), co, ch, from, org, title, need, status, mins, urgent: false, phone: phone() });
    }
  }

  const agenda = [
    { at: '09:30', title: 'BTL weekly production review', co: 'btl', where: 'Office, room 2' },
    { at: '13:00', title: 'Lunch with the Northwind team', co: 'btl', where: 'DIFC' },
    { at: '15:00', title: 'Okazzi supplier call', co: 'okz', where: 'Teams' },
    { at: '17:30', title: 'Sanadeeg factory visit', co: 'san', where: 'Al Quoz' }
  ];

  /* Arabic spellings the speech engine may return for names. */
  const arNames = { 'ليلى': 'Layla', 'عمر': 'Omar', 'كريم': 'Karim', 'نورة': 'Noura', 'نوره': 'Noura', 'عمران': 'Imran', 'دانة': 'Dana', 'دانه': 'Dana',
    'سارة': 'Sara', 'ساره': 'Sara', 'حسن': 'Hassan', 'رامي': 'Rami', 'هدى': 'Huda', 'هادي': 'Hadi', 'مايا': 'Maya', 'مريم': 'Mariam' };

  return { companies, items, agenda, arNames };
})();
