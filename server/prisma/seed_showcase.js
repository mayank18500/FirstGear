// Idempotent showcase seed script for hackathon demo data (local PostgreSQL)
// Run with: node prisma/seed_showcase.js
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const daysFromNow = (days, hourIst = 9, minute = 0) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  // Convert IST (UTC+5:30) to UTC
  const utcMinutes = hourIst * 60 + minute - 330;
  const h = Math.floor(utcMinutes / 60);
  const m = utcMinutes % 60;
  d.setUTCHours(h, m, 0, 0);
  return d;
};

const dateOnly = (days) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

async function main() {
  console.log('[SHOWCASE] Seeding rich hackathon demo data...');

  const [adminRole, staffRole, instructorRole, learnerRole] = await Promise.all([
    prisma.role.findUnique({ where: { name: 'ADMIN' } }),
    prisma.role.findUnique({ where: { name: 'STAFF' } }),
    prisma.role.findUnique({ where: { name: 'INSTRUCTOR' } }),
    prisma.role.findUnique({ where: { name: 'LEARNER' } }),
  ]);

  const adminUser = await prisma.user.findUnique({ where: { email: 'admin@firstgear.demo' } });
  const staffUser = await prisma.user.findUnique({ where: { email: 'staff@firstgear.demo' } });
  if (!adminRole || !staffRole || !instructorRole || !learnerRole || !staffUser) {
    throw new Error('Base seed not found. Run `npm run prisma:seed` first.');
  }

  const courses = await prisma.course.findMany();
  const byCourseCode = Object.fromEntries(courses.map((c) => [c.code, c]));
  const vehicles = await prisma.vehicle.findMany({ orderBy: { vehicleCode: 'asc' } });
  const cars = vehicles.filter((v) => v.vehicleType === 'CAR');
  const scooters = vehicles.filter((v) => v.vehicleType === 'SCOOTER');
  const demoPassHash = await bcrypt.hash('Demo@1234', 10);

  // 1. Additional instructors (total 5 active instructors for rich hierarchy)
  const extraInstructors = [
    {
      email: 'kavita.nair@firstgear.demo',
      firstName: 'Kavita',
      lastName: 'Nair',
      phone: '+91 9845100101',
      code: 'INS-SC-03',
      gender: 'FEMALE',
      category: 'BOTH',
      shiftStart: '06:00',
      shiftEnd: '14:00',
      spec: 'Defensive driving & highway confidence',
      licence: 'KA01-INS-2021-4401',
    },
    {
      email: 'arjun.deshmukh@firstgear.demo',
      firstName: 'Arjun',
      lastName: 'Deshmukh',
      phone: '+91 9845100102',
      code: 'INS-SC-04',
      gender: 'MALE',
      category: 'FOUR_WHEELER',
      shiftStart: '12:00',
      shiftEnd: '20:00',
      spec: 'City traffic & parallel parking',
      licence: 'KA03-INS-2022-5502',
    },
    {
      email: 'priya.menon@firstgear.demo',
      firstName: 'Priya',
      lastName: 'Menon',
      phone: '+91 9845100103',
      code: 'INS-SC-05',
      gender: 'FEMALE',
      category: 'TWO_WHEELER',
      shiftStart: '07:00',
      shiftEnd: '15:00',
      spec: 'Two-wheeler balance & urban safety',
      licence: 'KA05-INS-2023-6603',
    },
  ];

  for (const ins of extraInstructors) {
    await prisma.user.upsert({
      where: { email: ins.email },
      update: {},
      create: {
        email: ins.email,
        passwordHash: demoPassHash,
        firstName: ins.firstName,
        lastName: ins.lastName,
        phone: ins.phone,
        roleId: instructorRole.id,
        instructor: {
          create: {
            employeeCode: ins.code,
            gender: ins.gender,
            vehicleCategory: ins.category,
            shiftStart: ins.shiftStart,
            shiftEnd: ins.shiftEnd,
            specialization: ins.spec,
            licenceNumber: ins.licence,
            isActive: true,
          },
        },
      },
    });
  }

  const allInstructors = await prisma.instructor.findMany({
    include: { user: true },
    orderBy: { employeeCode: 'asc' },
  });
  const insByCode = Object.fromEntries(allInstructors.map((i) => [i.employeeCode, i]));

  // 2. Additional realistic learners (total 12 learners)
  const extraLearners = [
    { code: 'LRN-SC-01', firstName: 'Ananya', lastName: 'Iyer', email: 'ananya.iyer@firstgear.demo', phone: '+91 9900112201', status: 'COMPLETED', course: 'CAR_PLUS_LICENCE', ins: 'INS-SC-03', score: 4.8, llStatus: 'VERIFIED', llDaysAgo: 70, testResult: 'PASSED', attempt: 1, paid: 10500, govtPaid: 500, pickup: true },
    { code: 'LRN-SC-02', firstName: 'Riya', lastName: 'Kapoor', email: 'riya.kapoor@firstgear.demo', phone: '+91 9900112202', status: 'COMPLETED', course: 'CAR_PLUS_LICENCE', ins: 'INS-SC-03', score: 4.6, llStatus: 'VERIFIED', llDaysAgo: 65, testResult: 'PASSED', attempt: 1, paid: 10500, govtPaid: 500, pickup: true },
    { code: 'LRN-SC-03', firstName: 'Siddharth', lastName: 'Joshi', email: 'siddharth.joshi@firstgear.demo', phone: '+91 9900112203', status: 'COMPLETED', course: 'CAR_PLUS_LICENCE', ins: 'INS-DEMO-01', score: 4.4, llStatus: 'VERIFIED', llDaysAgo: 80, testResult: 'PASSED', attempt: 1, paid: 10500, govtPaid: 500, pickup: false },
    { code: 'LRN-SC-04', firstName: 'Neha', lastName: 'Kulkarni', email: 'neha.kulkarni@firstgear.demo', phone: '+91 9900112204', status: 'COMPLETED', course: 'TWO_WHEELER', ins: 'INS-SC-05', score: 4.5, llStatus: 'VERIFIED', llDaysAgo: 60, testResult: 'PASSED', attempt: 1, paid: 3500, govtPaid: 350, pickup: false },
    { code: 'LRN-SC-05', firstName: 'Vikash', lastName: 'Patel', email: 'vikash.patel@firstgear.demo', phone: '+91 9900112205', status: 'COMPLETED', course: 'CAR_PLUS_LICENCE', ins: 'INS-SC-04', score: 3.9, llStatus: 'VERIFIED', llDaysAgo: 90, testResult: 'PASSED_RETEST', attempt: 2, paid: 10500, govtPaid: 800, pickup: true },
    { code: 'LRN-SC-06', firstName: 'Ishita', lastName: 'Sen', email: 'ishita.sen@firstgear.demo', phone: '+91 9900112206', status: 'ACTIVE', course: 'CAR_LEARNER', ins: 'INS-DEMO-01', score: 3.7, llStatus: 'VERIFIED', llDaysAgo: 45, testResult: 'FAILED', attempt: 1, paid: 5000, govtPaid: 500, pickup: true },
    { code: 'LRN-SC-07', firstName: 'Aditya', lastName: 'Rao', email: 'aditya.rao@firstgear.demo', phone: '+91 9900112207', status: 'ACTIVE', course: 'CAR_PLUS_LICENCE', ins: 'INS-DEMO-02', score: 3.4, llStatus: 'VERIFIED', llDaysAgo: 40, testResult: 'SCHEDULED', attempt: 1, paid: 7000, govtPaid: 500, pickup: false },
    { code: 'LRN-SC-08', firstName: 'Tanvi', lastName: 'Bhat', email: 'tanvi.bhat@firstgear.demo', phone: '+91 9900112208', status: 'ACTIVE', course: 'CAR_LEARNER', ins: 'INS-SC-04', score: 3.2, llStatus: 'VERIFIED', llDaysAgo: 15, testResult: null, attempt: 0, paid: 4000, govtPaid: 0, pickup: false },
    { code: 'LRN-SC-09', firstName: 'Karan', lastName: 'Malhotra', email: 'karan.malhotra@firstgear.demo', phone: '+91 9900112209', status: 'ACTIVE', course: 'TWO_WHEELER', ins: 'INS-SC-05', score: 4.1, llStatus: 'PENDING', llDaysAgo: 10, testResult: null, attempt: 0, paid: 2000, govtPaid: 0, pickup: false },
    { code: 'LRN-SC-10', firstName: 'Divya', lastName: 'Pillai', email: 'divya.pillai@firstgear.demo', phone: '+91 9900112210', status: 'ACTIVE', course: 'CAR_PLUS_LICENCE', ins: 'INS-SC-03', score: 4.3, llStatus: 'VERIFIED', llDaysAgo: 165, testResult: 'SCHEDULED', attempt: 1, paid: 6000, govtPaid: 500, pickup: true }, // expiring soon!
    { code: 'LRN-SC-11', firstName: 'Rahul', lastName: 'Gupta', email: 'rahul.gupta@firstgear.demo', phone: '+91 9900112211', status: 'INACTIVE', course: 'REFRESHER', ins: 'INS-DEMO-02', score: 3.0, llStatus: 'VERIFIED', llDaysAgo: 200, testResult: null, attempt: 0, paid: 700, govtPaid: 0, pickup: false }, // expired LL!
  ];

  const methods = ['UPI', 'CARD', 'CASH', 'BANK_TRANSFER'];

  for (let idx = 0; idx < extraLearners.length; idx++) {
    const l = extraLearners[idx];
    const course = byCourseCode[l.course];
    const ins = insByCode[l.ins];
    const isScooter = course.vehicleCategory === 'TWO_WHEELER';
    const vehPool = isScooter ? scooters : cars;
    const veh = vehPool[idx % vehPool.length];

    const user = await prisma.user.upsert({
      where: { email: l.email },
      update: {},
      create: {
        email: l.email,
        passwordHash: demoPassHash,
        firstName: l.firstName,
        lastName: l.lastName,
        phone: l.phone,
        roleId: learnerRole.id,
        learner: {
          create: {
            learnerCode: l.code,
            status: l.status,
            prefersHomePickup: l.pickup,
            prefersWomanInstructor: l.firstName === 'Riya' || l.firstName === 'Ishita',
            pickupAddress: l.pickup ? `${10 + idx}th Cross, Koramangala, Bengaluru` : null,
          },
        },
      },
      include: { learner: true },
    });

    const learner = user.learner;
    const enrCode = `ENR-SC-${String(idx + 1).padStart(2, '0')}`;
    const enr = await prisma.enrollment.upsert({
      where: { enrollmentCode: enrCode },
      update: {},
      create: {
        enrollmentCode: enrCode,
        learnerId: learner.id,
        courseId: course.id,
        status: l.status === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
        agreedFeeInr: course.feeInr,
        lessonsTotal: course.totalLessons,
        lessonsUsed: l.status === 'COMPLETED' ? course.totalLessons : Math.max(2, idx % 8),
        simulatorSessionsTotal: course.simulatorSessions,
        simulatorSessionsUsed: l.status === 'COMPLETED' ? course.simulatorSessions : 0,
        prefersHomePickup: l.pickup,
      },
    });

    // Lessons (unique days/slots per vehicle & instructor to respect btree_gist)
    const completedCount = l.testResult === 'PASSED' || l.testResult === 'PASSED_RETEST' ? 3 : 2;
    for (let k = 0; k < completedCount; k++) {
      const lsnCode = `LSN-SC-${String(idx + 1).padStart(2, '0')}-${k + 1}`;
      const existing = await prisma.lesson.findUnique({ where: { lessonCode: lsnCode } });
      if (!existing) {
        const dayOffset = -(35 - idx * 2) - k * 3;
        const startHour = 7 + ((idx + k * 2) % 10);
        const start = daysFromNow(dayOffset, startHour, 0);
        const end = new Date(start.getTime() + course.lessonDurationMinutes * 60 * 1000);
        const lesson = await prisma.lesson.create({
          data: {
            lessonCode: lsnCode,
            enrollmentId: enr.id,
            learnerId: learner.id,
            instructorId: ins.id,
            vehicleId: veh.id,
            scheduledStart: start,
            scheduledEnd: end,
            durationMinutes: course.lessonDurationMinutes,
            status: 'COMPLETED',
            completedAt: end,
            creditConsumed: true,
            homePickup: l.pickup,
          },
        });

        const base = Math.max(1, Math.min(5, Math.round(l.score)));
        const alt = Math.max(1, Math.min(5, Math.round(l.score - 0.3)));
        await prisma.lessonAssessment.upsert({
          where: { lessonId: lesson.id },
          update: {},
          create: {
            lessonId: lesson.id,
            learnerId: learner.id,
            instructorId: ins.id,
            clutchControl: base,
            steeringControl: base,
            brakingSmoothness: Math.min(5, base + (k === completedCount - 1 ? 1 : 0)),
            laneDiscipline: alt,
            parkingSkill: alt,
            trafficAwareness: base,
            roadSignCompliance: Math.min(5, base + (l.score >= 4.4 ? 1 : 0)),
            overallScore: Number((l.score - (k === 0 ? 0.1 : 0)).toFixed(2)),
            readyForTest: l.score >= 4.0,
            feedback:
              l.score >= 4.3
                ? 'Strong control and calm decision-making in traffic.'
                : 'Good progress; continue refining clutch modulation and mirror checks.',
          },
        });
      }
    }

    // Add 1 upcoming lesson for active learners
    if (l.status === 'ACTIVE') {
      const upCode = `LSN-SC-UP-${String(idx + 1).padStart(2, '0')}`;
      const existingUp = await prisma.lesson.findUnique({ where: { lessonCode: upCode } });
      if (!existingUp) {
        const upStart = daysFromNow(1 + (idx % 5), 8 + (idx % 9), 0);
        const upEnd = new Date(upStart.getTime() + course.lessonDurationMinutes * 60 * 1000);
        await prisma.lesson.create({
          data: {
            lessonCode: upCode,
            enrollmentId: enr.id,
            learnerId: learner.id,
            instructorId: ins.id,
            vehicleId: veh.id,
            scheduledStart: upStart,
            scheduledEnd: upEnd,
            durationMinutes: course.lessonDurationMinutes,
            status: 'SCHEDULED',
            homePickup: l.pickup,
          },
        });
      }
    }

    // Learner Licence
    const llNumber = `KA01-2026-SC${String(idx + 1).padStart(4, '0')}`;
    const llIssue = dateOnly(-l.llDaysAgo);
    const llExpiry = dateOnly(-l.llDaysAgo + 180);
    const ll = await prisma.learnerLicence.upsert({
      where: { licenceNumber: llNumber },
      update: {},
      create: {
        learnerId: learner.id,
        licenceNumber: llNumber,
        vehicleCategory: course.vehicleCategory,
        rtoOffice: idx % 2 === 0 ? 'KA-01 Koramangala' : 'KA-03 Indiranagar',
        issueDate: llIssue,
        expiryDate: llExpiry,
        verificationStatus: l.llStatus,
        verifiedById: l.llStatus === 'VERIFIED' ? staffUser.id : null,
        verifiedAt: l.llStatus === 'VERIFIED' ? dateOnly(-l.llDaysAgo + 2) : null,
      },
    });

    // RTO Tests
    if (l.testResult === 'PASSED') {
      await prisma.rtoTest.upsert({
        where: { testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1` },
        update: {},
        create: {
          testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          learnerLicenceId: ll.id,
          attemptNumber: 1,
          testDate: daysFromNow(-(10 + idx), 10, 0),
          rtoOffice: ll.rtoOffice,
          allocatedVehicleId: veh.id,
          result: 'PASSED',
          examinerNotes: 'Cleared track and road test cleanly on first attempt.',
        },
      });
    } else if (l.testResult === 'PASSED_RETEST') {
      const failTest = await prisma.rtoTest.upsert({
        where: { testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1` },
        update: {},
        create: {
          testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          learnerLicenceId: ll.id,
          attemptNumber: 1,
          testDate: daysFromNow(-28, 11, 0),
          rtoOffice: ll.rtoOffice,
          allocatedVehicleId: veh.id,
          result: 'FAILED',
          examinerNotes: 'Missed stop line at H-track.',
        },
      });
      await prisma.rtoTest.upsert({
        where: { testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-2` },
        update: {},
        create: {
          testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-2`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          learnerLicenceId: ll.id,
          attemptNumber: 2,
          testDate: daysFromNow(-7, 10, 30),
          rtoOffice: ll.rtoOffice,
          allocatedVehicleId: veh.id,
          result: 'PASSED',
          previousTestId: failTest.id,
          examinerNotes: 'Passed cleanly on retest after extra practice.',
        },
      });
    } else if (l.testResult === 'FAILED') {
      await prisma.rtoTest.upsert({
        where: { testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1` },
        update: {},
        create: {
          testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          learnerLicenceId: ll.id,
          attemptNumber: 1,
          testDate: daysFromNow(-12, 10, 0),
          rtoOffice: ll.rtoOffice,
          allocatedVehicleId: veh.id,
          result: 'FAILED',
          examinerNotes: 'Needs extra reverse-parking practice before retest.',
        },
      });
    } else if (l.testResult === 'SCHEDULED') {
      await prisma.rtoTest.upsert({
        where: { testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1` },
        update: {},
        create: {
          testCode: `RTO-SC-${String(idx + 1).padStart(2, '0')}-1`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          learnerLicenceId: ll.id,
          attemptNumber: 1,
          testDate: daysFromNow(4 + (idx % 6), 10, 0),
          rtoOffice: ll.rtoOffice,
          allocatedVehicleId: veh.id,
          result: 'SCHEDULED',
        },
      });
    }

    // Payments & GST Invoices
    const rcpCode = `RCP-SC-${String(idx + 1).padStart(2, '0')}`;
    const payment = await prisma.payment.upsert({
      where: { receiptNumber: rcpCode },
      update: {},
      create: {
        receiptNumber: rcpCode,
        learnerId: learner.id,
        enrollmentId: enr.id,
        category: 'COURSE_FEE',
        method: methods[idx % methods.length],
        amountInr: l.paid,
        referenceNumber: `TXN-SC-${1000 + idx}`,
        status: 'COMPLETED',
        paidAt: daysFromNow(-(idx * 2)),
        recordedById: staffUser.id,
      },
    });

    if (l.govtPaid > 0) {
      await prisma.payment.upsert({
        where: { receiptNumber: `RCP-SC-G-${String(idx + 1).padStart(2, '0')}` },
        update: {},
        create: {
          receiptNumber: `RCP-SC-G-${String(idx + 1).padStart(2, '0')}`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          category: 'GOVT_LICENCE_FEE',
          method: 'CASH',
          amountInr: l.govtPaid,
          status: 'COMPLETED',
          paidAt: daysFromNow(-(idx * 2)),
          recordedById: staffUser.id,
        },
      });
    }

    if (idx < 6) {
      const subtotal = l.paid;
      const cgst = Number(((subtotal * 9) / 100).toFixed(2));
      const sgst = Number(((subtotal * 9) / 100).toFixed(2));
      await prisma.invoice.upsert({
        where: { invoiceNumber: `INV-SC-${String(idx + 1).padStart(2, '0')}` },
        update: {},
        create: {
          invoiceNumber: `INV-SC-${String(idx + 1).padStart(2, '0')}`,
          learnerId: learner.id,
          enrollmentId: enr.id,
          subtotalInr: subtotal,
          gstRatePercent: 18,
          cgstInr: cgst,
          sgstInr: sgst,
          govtFeeInr: l.govtPaid,
          totalAmountInr: subtotal + cgst + sgst + l.govtPaid,
          payments: { connect: [{ id: payment.id }] },
        },
      });
    }
  }

  // 3. Enquiries across all statuses
  const extraEnquiries = [
    { code: 'ENQ-SC-01', name: 'Manish Hegde', phone: '+91 9845200001', source: 'WEBSITE', status: 'NEW', course: 'CAR_PLUS_LICENCE' },
    { code: 'ENQ-SC-02', name: 'Pooja Bhatia', phone: '+91 9845200002', source: 'WHATSAPP', status: 'CONTACTED', course: 'TWO_WHEELER' },
    { code: 'ENQ-SC-03', name: 'Suresh Babu', phone: '+91 9845200003', source: 'REFERRAL', status: 'FOLLOW_UP', course: 'CAR_LEARNER' },
    { code: 'ENQ-SC-04', name: 'Nandini Rao', phone: '+91 9845200004', source: 'PHONE', status: 'CONVERTED', course: 'CAR_PLUS_LICENCE' },
    { code: 'ENQ-SC-05', name: 'Deepak Joshi', phone: '+91 9845200005', source: 'WALK_IN', status: 'CONVERTED', course: 'TWO_WHEELER' },
    { code: 'ENQ-SC-06', name: 'Aisha Khan', phone: '+91 9845200006', source: 'WEBSITE', status: 'CONVERTED', course: 'CAR_PLUS_LICENCE' },
    { code: 'ENQ-SC-07', name: 'Tarun Verma', phone: '+91 9845200007', source: 'PHONE', status: 'LOST', course: 'REFRESHER' },
    { code: 'ENQ-SC-08', name: 'Shruti Desai', phone: '+91 9845200008', source: 'WHATSAPP', status: 'NEW', course: 'CAR_LEARNER' },
  ];
  for (const e of extraEnquiries) {
    await prisma.enquiry.upsert({
      where: { enquiryCode: e.code },
      update: {},
      create: {
        enquiryCode: e.code,
        fullName: e.name,
        phone: e.phone,
        source: e.source,
        status: e.status,
        interestedCourseId: byCourseCode[e.course]?.id || null,
        assignedToId: staffUser.id,
      },
    });
  }

  // 4. Payroll for current month
  const now = new Date();
  const yr = now.getUTCFullYear();
  const mo = now.getUTCMonth() + 1;
  const salaries = [
    { code: 'INS-SC-03', base: 34000, bonus: 4000, ded: 0, status: 'PAID' },
    { code: 'INS-DEMO-01', base: 32000, bonus: 2500, ded: 0, status: 'PAID' },
    { code: 'INS-SC-05', base: 28000, bonus: 2000, ded: 0, status: 'PENDING' },
    { code: 'INS-SC-04', base: 30000, bonus: 1000, ded: 500, status: 'PENDING' },
    { code: 'INS-DEMO-02', base: 29000, bonus: 0, ded: 0, status: 'PENDING' },
  ];
  for (const s of salaries) {
    const ins = insByCode[s.code];
    if (!ins) continue;
    await prisma.payrollRecord.upsert({
      where: { instructorId_periodYear_periodMonth: { instructorId: ins.id, periodYear: yr, periodMonth: mo } },
      update: {},
      create: {
        instructorId: ins.id,
        periodYear: yr,
        periodMonth: mo,
        baseSalary: s.base,
        bonus: s.bonus,
        deductions: s.ded,
        netPay: s.base + s.bonus - s.ded,
        status: s.status,
        paidAt: s.status === 'PAID' ? now : null,
      },
    });
  }

  // 5. Traffic fine + Breakdown + extra expense (idempotent)
  if (cars[1]) {
    await prisma.trafficFine.upsert({
      where: { challanNumber: 'CHL-SC-2026-01' },
      update: {},
      create: {
        vehicleId: cars[1].id,
        instructorId: insByCode['INS-SC-04']?.id || null,
        challanNumber: 'CHL-SC-2026-01',
        fineDate: dateOnly(-9),
        violation: 'Signal jump during training route',
        amountInr: 1000,
        status: 'UNPAID',
      },
    });
  }

  const bdCount = await prisma.breakdownReport.count();
  if (bdCount === 0 && cars[2]) {
    await prisma.breakdownReport.create({
      data: {
        vehicleId: cars[2].id,
        reportedById: adminUser?.id || null,
        location: 'Sony World Junction, Koramangala',
        description: 'Clutch cable snapped during afternoon lesson.',
        severity: 'HIGH',
        status: 'OPEN',
        reassignedCount: 1,
      },
    });
  }

  const rentCount = await prisma.expense.count({ where: { category: 'RENT' } });
  if (rentCount === 0) {
    await prisma.expense.createMany({
      data: [
        { category: 'RENT', description: 'Branch office & parking bay rent', amountInr: 45000, expenseDate: dateOnly(-15), recordedById: adminUser?.id || null },
        { category: 'UTILITIES', description: 'Electricity & internet', amountInr: 6800, expenseDate: dateOnly(-10), recordedById: adminUser?.id || null },
        { category: 'FINE', description: 'CAR-02 pending challan provision', amountInr: 1000, expenseDate: dateOnly(-9), vehicleId: cars[1]?.id || null, recordedById: adminUser?.id || null },
      ],
    });
  }

  console.log('[SHOWCASE] Complete! Seeded extra instructors, learners, lessons, assessments, LLs, RTO tests, payments, invoices, payroll, enquiries & fleet records.');
}

main()
  .catch((err) => {
    console.error('[SHOWCASE] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
