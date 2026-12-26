const path = require('path');
const dotenv = require('dotenv');
const { PrismaClient } = require('@prisma/client');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const roles = [
  {
    name: 'ADMIN',
    description: 'Complete system access including users, courses, fleet, finance, and analytics.',
  },
  {
    name: 'STAFF',
    description: 'Manages enquiries, learner registrations, documents, enrollments, payments, and RTO paperwork.',
  },
  {
    name: 'INSTRUCTOR',
    description: 'Views assigned lessons/learners, records progress, adds feedback, and updates skill assessments.',
  },
  {
    name: 'LEARNER',
    description: 'Manages own profile, course progress, lesson bookings, theory tests, and payment history.',
  },
];

const courses = [
  {
    code: 'TWO_WHEELER',
    name: 'Two-Wheeler',
    description: '10 scooter riding lessons (30 minutes each) including road-sign theory class.',
    vehicleCategory: 'TWO_WHEELER',
    feeInr: 3500.0,
    isPerLesson: false,
    totalLessons: 10,
    lessonDurationMinutes: 30,
    includesHomePickup: false,
    includesTheory: true,
    simulatorSessions: 0,
    includesLicenceAssistance: false,
    includesRtoBooking: false,
    includesTestVehicle: false,
    isActive: true,
  },
  {
    code: 'CAR_LEARNER',
    name: 'Car Learner',
    description: '20 dual-control car lessons (45 min each) with home pickup, theory classes, and 4 simulator sessions.',
    vehicleCategory: 'FOUR_WHEELER',
    feeInr: 7500.0,
    isPerLesson: false,
    totalLessons: 20,
    lessonDurationMinutes: 45,
    includesHomePickup: true,
    includesTheory: true,
    simulatorSessions: 4,
    includesLicenceAssistance: false,
    includesRtoBooking: false,
    includesTestVehicle: false,
    isActive: true,
  },
  {
    code: 'CAR_PLUS_LICENCE',
    name: 'Car + Licence',
    description:
      'Includes everything in Car Learner plus licence application assistance, RTO test booking, and school car for the driving test.',
    vehicleCategory: 'FOUR_WHEELER',
    feeInr: 10500.0,
    isPerLesson: false,
    totalLessons: 20,
    lessonDurationMinutes: 45,
    includesHomePickup: true,
    includesTheory: true,
    simulatorSessions: 4,
    includesLicenceAssistance: true,
    includesRtoBooking: true,
    includesTestVehicle: true,
    isActive: true,
  },
  {
    code: 'REFRESHER',
    name: 'Refresher',
    description: 'One-hour refresher driving lesson billed per lesson.',
    vehicleCategory: 'FOUR_WHEELER',
    feeInr: 700.0,
    isPerLesson: true,
    totalLessons: 1,
    lessonDurationMinutes: 60,
    includesHomePickup: false,
    includesTheory: false,
    simulatorSessions: 0,
    includesLicenceAssistance: false,
    includesRtoBooking: false,
    includesTestVehicle: false,
    isActive: true,
  },
];

async function main() {
  console.log('[SEED] Seeding roles...');
  for (const role of roles) {
    await prisma.role.upsert({
      where: { name: role.name },
      update: { description: role.description },
      create: role,
    });
  }

  console.log('[SEED] Seeding courses...');
  for (const course of courses) {
    await prisma.course.upsert({
      where: { code: course.code },
      update: course,
      create: course,
    });
  }

  console.log('[SEED] Seeding fleet (12 dual-control cars + 6 scooters)...');
  const carModels = [
    ['Maruti Suzuki', 'Swift', 'Manual'],
    ['Hyundai', 'Grand i10 Nios', 'Manual'],
    ['Tata', 'Tiago', 'Manual'],
    ['Maruti Suzuki', 'WagonR', 'Manual'],
    ['Honda', 'Amaze', 'Automatic'],
    ['Hyundai', 'i20', 'Manual'],
  ];

  for (let i = 1; i <= 12; i += 1) {
    const [make, model, tx] = carModels[(i - 1) % carModels.length];
    const num = String(i).padStart(2, '0');
    await prisma.vehicle.upsert({
      where: { vehicleCode: `CAR-${num}` },
      update: {},
      create: {
        vehicleCode: `CAR-${num}`,
        registrationNumber: `KA01FG${1000 + i}`,
        vehicleType: 'CAR',
        make,
        model,
        year: 2024,
        color: i % 2 === 0 ? 'White' : 'Silver',
        transmission: tx === 'Automatic' ? 'AUTOMATIC' : 'MANUAL',
        hasDualControl: true,
        fuelType: i % 3 === 0 ? 'CNG' : 'Petrol',
        status: 'AVAILABLE',
        odometerKm: 5000 + i * 750,
      },
    });
  }

  for (let i = 1; i <= 6; i += 1) {
    const num = String(i).padStart(2, '0');
    await prisma.vehicle.upsert({
      where: { vehicleCode: `SCT-${num}` },
      update: {},
      create: {
        vehicleCode: `SCT-${num}`,
        registrationNumber: `KA01SG${2000 + i}`,
        vehicleType: 'SCOOTER',
        make: i % 2 === 0 ? 'TVS' : 'Honda',
        model: i % 2 === 0 ? 'Jupiter' : 'Activa 6G',
        year: 2025,
        color: i % 2 === 0 ? 'Grey' : 'Black',
        transmission: 'AUTOMATIC',
        hasDualControl: false,
        fuelType: 'Petrol',
        status: 'AVAILABLE',
        odometerKm: 1200 + i * 320,
      },
    });
  }

  console.log('[SEED] Seeding theory practice questions...');
  const theoryQuestions = [
    {
      code: 'THQ-001',
      category: 'ROAD_SIGNS',
      difficulty: 'EASY',
      signTag: 'STOP',
      questionText: 'What shape is a mandatory STOP road sign in India?',
      options: ['Triangle', 'Octagon', 'Circle', 'Rectangle'],
      correctIndex: 1,
      explanation: 'A STOP sign is an octagonal red sign requiring a complete halt before the stop line.',
    },
    {
      code: 'THQ-002',
      category: 'ROAD_SIGNS',
      difficulty: 'EASY',
      signTag: 'GIVE_WAY',
      questionText: 'An inverted red-bordered triangle sign indicates:',
      options: ['School ahead', 'Give way', 'No parking', 'Hospital nearby'],
      correctIndex: 1,
      explanation: 'An inverted triangle means Give Way to traffic on the main road.',
    },
    {
      code: 'THQ-003',
      category: 'ROAD_SIGNS',
      difficulty: 'EASY',
      signTag: 'NO_ENTRY',
      questionText: 'Mandatory (regulatory) road signs in India are generally enclosed in which shape?',
      options: ['Circle', 'Triangle', 'Square', 'Pentagon'],
      correctIndex: 0,
      explanation: 'Most mandatory signs are circular (exceptions: STOP octagon and GIVE WAY inverted triangle).',
    },
    {
      code: 'THQ-004',
      category: 'ROAD_SIGNS',
      difficulty: 'MEDIUM',
      signTag: 'SPEED_LIMIT',
      questionText: 'What do cautionary (warning) road signs look like?',
      options: ['Blue circles', 'Red-bordered triangles', 'Green rectangles', 'Yellow squares'],
      correctIndex: 1,
      explanation: 'Cautionary signs are equilateral triangles with a red border warning of hazards ahead.',
    },
    {
      code: 'THQ-005',
      category: 'TRAFFIC_RULES',
      difficulty: 'EASY',
      signTag: null,
      questionText: 'On which side of a two-way road must vehicles be driven in India?',
      options: ['Right side', 'Center lane', 'Left side', 'Either side'],
      correctIndex: 2,
      explanation: 'India follows left-hand traffic rules; keep left on two-way roads.',
    },
    {
      code: 'THQ-006',
      category: 'TRAFFIC_RULES',
      difficulty: 'EASY',
      signTag: 'OVERTAKE',
      questionText: 'Which side should you normally overtake another moving vehicle from?',
      options: ['Left side', 'Right side', 'Shoulder lane', 'Either side at intersections'],
      correctIndex: 1,
      explanation: 'Always overtake from the right side unless the vehicle ahead is turning right.',
    },
    {
      code: 'THQ-007',
      category: 'TRAFFIC_RULES',
      difficulty: 'EASY',
      signTag: 'ZEBRA_CROSSING',
      questionText: 'When approaching a pedestrian zebra crossing with people waiting to cross, you should:',
      options: [
        'Honk and speed up',
        'Stop and let pedestrians cross safely',
        'Swerve around them',
        'Flash high beam continuously',
      ],
      correctIndex: 1,
      explanation: 'Pedestrians have priority at zebra crossings; slow down and stop safely.',
    },
    {
      code: 'THQ-008',
      category: 'RIGHT_OF_WAY',
      difficulty: 'MEDIUM',
      signTag: 'ROUNDABOUT',
      questionText: 'When entering a roundabout, who has the right of way?',
      options: [
        'Vehicles entering from the left',
        'Vehicles already inside the roundabout',
        'Fastest approaching vehicle',
        'Heavy vehicles only',
      ],
      correctIndex: 1,
      explanation: 'Always yield to traffic already circulating inside the roundabout (from your right).',
    },
    {
      code: 'THQ-009',
      category: 'RIGHT_OF_WAY',
      difficulty: 'EASY',
      signTag: 'AMBULANCE',
      questionText: 'When an ambulance with a flashing siren approaches from behind, you must:',
      options: [
        'Maintain speed in your lane',
        'Give way safely by pulling to the left',
        'Follow it closely to beat traffic',
        'Brake suddenly in the middle of the road',
      ],
      correctIndex: 1,
      explanation: 'Emergency vehicles must be given clear passage immediately and safely.',
    },
    {
      code: 'THQ-010',
      category: 'SAFETY',
      difficulty: 'EASY',
      signTag: null,
      questionText: 'How long is a Learner’s Licence valid in India from the date of issue?',
      options: ['30 days', '3 months', '6 months', '1 year'],
      correctIndex: 2,
      explanation: 'A Learner’s Licence is valid for 6 months, and you can take the permanent driving test after 30 days.',
    },
    {
      code: 'THQ-011',
      category: 'SAFETY',
      difficulty: 'EASY',
      signTag: null,
      questionText: 'What is the minimum waiting period after receiving a Learner’s Licence before taking a driving test?',
      options: ['7 days', '15 days', '30 days', '60 days'],
      correctIndex: 2,
      explanation: 'A learner must hold a valid Learner’s Licence for at least 30 days before the RTO driving test.',
    },
    {
      code: 'THQ-012',
      category: 'SAFETY',
      difficulty: 'MEDIUM',
      signTag: 'NO_HORN',
      questionText: 'Honking is strictly prohibited near:',
      options: ['Highways', 'Hospitals and schools', 'Petrol stations', 'Shopping malls'],
      correctIndex: 1,
      explanation: 'Silence zones around hospitals, schools, and courts prohibit unnecessary honking.',
    },
    {
      code: 'THQ-013',
      category: 'TRAFFIC_RULES',
      difficulty: 'MEDIUM',
      signTag: 'YELLOW_SIGNAL',
      questionText: 'A blinking amber (yellow) traffic signal means:',
      options: [
        'Stop completely until green',
        'Proceed at maximum speed',
        'Slow down and proceed with caution',
        'Road closed ahead',
      ],
      correctIndex: 2,
      explanation: 'A flashing yellow signal warns drivers to slow down and pass through carefully.',
    },
    {
      code: 'THQ-014',
      category: 'PENALTIES',
      difficulty: 'MEDIUM',
      signTag: null,
      questionText: 'What is the legal blood alcohol content (BAC) limit for driving in India?',
      options: ['0.03% (30 mg per 100 ml)', '0.08%', '0.10%', '0.05%'],
      correctIndex: 0,
      explanation: 'Under the Motor Vehicles Act, exceeding 30 mg of alcohol per 100 ml of blood is an offence.',
    },
    {
      code: 'THQ-015',
      category: 'SAFETY',
      difficulty: 'EASY',
      signTag: 'PARKING',
      questionText: 'Which vehicles MUST display an “L” plate on the front and rear?',
      options: [
        'Commercial taxis',
        'Vehicles driven by Learner’s Licence holders',
        'Electric vehicles',
        'Newly purchased cars',
      ],
      correctIndex: 1,
      explanation: 'Learner vehicles must clearly display a red “L” on a white background on front and rear.',
    },
  ];

  for (const q of theoryQuestions) {
    await prisma.theoryQuestion.upsert({
      where: { code: q.code },
      update: q,
      create: q,
    });
  }

  console.log(
    '[SEED] Complete! Seeded 4 roles, 4 courses, 12 dual-control cars, 6 scooters, and 15 theory questions.'
  );

  // ========================================================================
  // Showcase Demo Accounts & Realistic Sample Records (idempotent)
  // Set SEED_DEMO=false in server/.env to skip demo accounts in production.
  // ========================================================================
  if (process.env.SEED_DEMO !== 'false') {
    const bcrypt = require('bcrypt');
    console.log('[SEED] Seeding showcase demo accounts...');

    const [adminRole, staffRole, instructorRole, learnerRole] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'ADMIN' } }),
      prisma.role.findUnique({ where: { name: 'STAFF' } }),
      prisma.role.findUnique({ where: { name: 'INSTRUCTOR' } }),
      prisma.role.findUnique({ where: { name: 'LEARNER' } }),
    ]);

    const hashCache = new Map();
    const getHash = async (pwd) => {
      if (!hashCache.has(pwd)) hashCache.set(pwd, await bcrypt.hash(pwd, 10));
      return hashCache.get(pwd);
    };

    // 1. Demo ADMIN
    await prisma.user.upsert({
      where: { email: 'admin@firstgear.demo' },
      update: {},
      create: {
        roleId: adminRole.id,
        email: 'admin@firstgear.demo',
        phone: '+91 9000000001',
        firstName: 'Vikram',
        lastName: 'Mehta',
        passwordHash: await getHash('Admin@1234'),
        isActive: true,
      },
    });

    // 2. Demo STAFF
    const demoStaffUser = await prisma.user.upsert({
      where: { email: 'staff@firstgear.demo' },
      update: {},
      create: {
        roleId: staffRole.id,
        email: 'staff@firstgear.demo',
        phone: '+91 9000000002',
        firstName: 'Priya',
        lastName: 'Nair',
        passwordHash: await getHash('Staff@1234'),
        isActive: true,
        staff: {
          create: {
            employeeCode: 'STF-DEMO-01',
            designation: 'Front Desk Coordinator',
            department: 'Operations',
          },
        },
      },
    });

    // 3. Demo INSTRUCTOR (woman instructor covering both car & scooter)
    const demoInstructorUser = await prisma.user.upsert({
      where: { email: 'instructor@firstgear.demo' },
      update: {},
      create: {
        roleId: instructorRole.id,
        email: 'instructor@firstgear.demo',
        phone: '+91 9000000003',
        firstName: 'Meera',
        lastName: 'Sharma',
        passwordHash: await getHash('Instructor@1234'),
        isActive: true,
        instructor: {
          create: {
            employeeCode: 'INS-DEMO-01',
            gender: 'FEMALE',
            licenceNumber: 'KA01-2019-DEMO01',
            vehicleCategory: 'BOTH',
            specialization: 'Defensive driving & beginner confidence',
            shiftStart: '06:00',
            shiftEnd: '20:00',
            baseSalaryInr: 32000,
            isActive: true,
          },
        },
      },
      include: { instructor: true },
    });

    // Second instructor (male, cars) for richer scheduling dropdowns
    await prisma.user.upsert({
      where: { email: 'rohan.instructor@firstgear.demo' },
      update: {},
      create: {
        roleId: instructorRole.id,
        email: 'rohan.instructor@firstgear.demo',
        phone: '+91 9000000005',
        firstName: 'Rohan',
        lastName: 'Kulkarni',
        passwordHash: await getHash('Instructor@1234'),
        isActive: true,
        instructor: {
          create: {
            employeeCode: 'INS-DEMO-02',
            gender: 'MALE',
            licenceNumber: 'KA01-2020-DEMO02',
            vehicleCategory: 'FOUR_WHEELER',
            specialization: 'Highway driving & parallel parking',
            shiftStart: '08:00',
            shiftEnd: '18:00',
            baseSalaryInr: 30000,
            isActive: true,
          },
        },
      },
    });

    // 4. Demo LEARNER
    const demoLearnerUser = await prisma.user.upsert({
      where: { email: 'learner@firstgear.demo' },
      update: {},
      create: {
        roleId: learnerRole.id,
        email: 'learner@firstgear.demo',
        phone: '+91 9000000004',
        firstName: 'Aarav',
        lastName: 'Verma',
        passwordHash: await getHash('Learner@1234'),
        isActive: true,
        learner: {
          create: {
            learnerCode: 'LRN-DEMO-01',
            gender: 'MALE',
            address: '12th Main, Indiranagar, Bengaluru',
            pickupAddress: '12th Main, Indiranagar, Bengaluru',
            emergencyContactName: 'Rajesh Verma',
            emergencyContactPhone: '+91 9888800001',
            prefersHomePickup: true,
            prefersWomanInstructor: true,
            status: 'ACTIVE',
          },
        },
      },
      include: { learner: true },
    });

    // Seed sample course enrollment for demo learner
    const carPlusLicence = await prisma.course.findUnique({ where: { code: 'CAR_PLUS_LICENCE' } });
    const twoWheeler = await prisma.course.findUnique({ where: { code: 'TWO_WHEELER' } });
    const demoCar = await prisma.vehicle.findUnique({ where: { vehicleCode: 'CAR-01' } });

    if (carPlusLicence && demoLearnerUser.learner) {
      const enr = await prisma.enrollment.upsert({
        where: { enrollmentCode: 'ENR-DEMO-001' },
        update: {},
        create: {
          enrollmentCode: 'ENR-DEMO-001',
          learnerId: demoLearnerUser.learner.id,
          courseId: carPlusLicence.id,
          status: 'ACTIVE',
          agreedFeeInr: carPlusLicence.feeInr,
          lessonsTotal: carPlusLicence.totalLessons,
          lessonsUsed: 1,
          simulatorSessionsTotal: carPlusLicence.simulatorSessions,
          simulatorSessionsUsed: 1,
          prefersHomePickup: true,
          prefersWomanInstructor: true,
          notes: 'Demo enrollment for showcase',
        },
      });

      // Seed 1 completed assessed lesson + 1 upcoming lesson with reminder
      if (demoInstructorUser.instructor && demoCar) {
        const pastStart = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
        pastStart.setUTCHours(4, 30, 0, 0); // 10:00 AM IST
        const pastEnd = new Date(pastStart.getTime() + 45 * 60 * 1000);

        const completedLesson = await prisma.lesson.upsert({
          where: { lessonCode: 'LSN-DEMO-001' },
          update: {},
          create: {
            lessonCode: 'LSN-DEMO-001',
            enrollmentId: enr.id,
            learnerId: demoLearnerUser.learner.id,
            instructorId: demoInstructorUser.instructor.id,
            vehicleId: demoCar.id,
            scheduledStart: pastStart,
            scheduledEnd: pastEnd,
            durationMinutes: 45,
            status: 'COMPLETED',
            homePickup: true,
            pickupAddress: '12th Main, Indiranagar, Bengaluru',
            womanInstructorRequested: true,
            creditConsumed: true,
            completedAt: pastEnd,
          },
        });

        await prisma.lessonAssessment.upsert({
          where: { lessonId: completedLesson.id },
          update: {},
          create: {
            lessonId: completedLesson.id,
            learnerId: demoLearnerUser.learner.id,
            instructorId: demoInstructorUser.instructor.id,
            clutchControl: 4,
            steeringControl: 4,
            brakingSmoothness: 5,
            laneDiscipline: 4,
            parkingSkill: 3,
            trafficAwareness: 4,
            roadSignCompliance: 5,
            overallScore: 4.14,
            readyForTest: false,
            feedback: 'Great smoothness with braking and road signs. Keep practicing reverse parking.',
            homework: 'Review roundabout right-of-way and mirror checks before lane changes.',
          },
        });

        const nextStart = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        nextStart.setUTCHours(3, 30, 0, 0); // 09:00 AM IST
        const nextEnd = new Date(nextStart.getTime() + 45 * 60 * 1000);

        const existingUpcoming = await prisma.lesson.findUnique({
          where: { lessonCode: 'LSN-DEMO-002' },
        });
        if (!existingUpcoming) {
          await prisma.lesson.create({
            data: {
              lessonCode: 'LSN-DEMO-002',
              enrollmentId: enr.id,
              learnerId: demoLearnerUser.learner.id,
              instructorId: demoInstructorUser.instructor.id,
              vehicleId: demoCar.id,
              scheduledStart: nextStart,
              scheduledEnd: nextEnd,
              durationMinutes: 45,
              status: 'SCHEDULED',
              homePickup: true,
              pickupAddress: '12th Main, Indiranagar, Bengaluru',
              womanInstructorRequested: true,
              reminders: {
                create: [
                  {
                    recipientUserId: demoLearnerUser.id,
                    channel: 'IN_APP',
                    scheduledFor: new Date(nextStart.getTime() - 2 * 60 * 60 * 1000),
                    message:
                      'Reminder: Your Car + Licence lesson (LSN-DEMO-002) with Meera Sharma starts at 09:00 AM.',
                  },
                  {
                    recipientUserId: demoInstructorUser.id,
                    channel: 'IN_APP',
                    scheduledFor: new Date(nextStart.getTime() - 2 * 60 * 60 * 1000),
                    message:
                      'Reminder: Upcoming lesson (LSN-DEMO-002) with Aarav Verma in CAR-01.',
                  },
                ],
              },
            },
          });
        }
      }

      // Seed 1 sample theory attempt for demo learner
      const attemptCount = await prisma.theoryTestAttempt.count({
        where: { learnerId: demoLearnerUser.learner.id },
      });
      if (attemptCount === 0) {
        const sampleQs = await prisma.theoryQuestion.findMany({ take: 5, orderBy: { code: 'asc' } });
        const graded = sampleQs.map((q, idx) => ({
          questionId: q.id,
          code: q.code,
          questionText: q.questionText,
          options: q.options,
          selectedIndex: idx < 4 ? q.correctIndex : (q.correctIndex + 1) % 4,
          correctIndex: q.correctIndex,
          isCorrect: idx < 4,
          explanation: q.explanation,
        }));
        await prisma.theoryTestAttempt.create({
          data: {
            learnerId: demoLearnerUser.learner.id,
            totalQuestions: 5,
            correctAnswers: 4,
            scorePercent: 80,
            passed: true,
            answers: graded,
          },
        });
      }
    }

    // Seed 2 realistic enquiries for Staff/Admin demo
    await prisma.enquiry.upsert({
      where: { enquiryCode: 'ENQ-DEMO-001' },
      update: {},
      create: {
        enquiryCode: 'ENQ-DEMO-001',
        fullName: 'Sneha Reddy',
        email: 'sneha.lead@example.com',
        phone: '+91 9845011223',
        source: 'WHATSAPP',
        status: 'NEW',
        interestedCourseId: twoWheeler?.id || null,
        prefersWomanInstructor: true,
        notes: 'Interested in evening scooter lessons after 6 PM.',
        assignedToId: demoStaffUser.id,
      },
    });
    await prisma.enquiry.upsert({
      where: { enquiryCode: 'ENQ-DEMO-002' },
      update: {},
      create: {
        enquiryCode: 'ENQ-DEMO-002',
        fullName: 'Karthik Rao',
        email: 'karthik.lead@example.com',
        phone: '+91 9845044556',
        source: 'WALK_IN',
        status: 'FOLLOW_UP',
        interestedCourseId: carPlusLicence?.id || null,
        prefersHomePickup: true,
        notes: 'Asked about weekend simulator sessions and licence paperwork.',
        assignedToId: demoStaffUser.id,
      },
    });

    console.log('[SEED] Demo accounts ready:');
    console.log('  ADMIN      -> admin@firstgear.demo      / Admin@1234');
    console.log('  STAFF      -> staff@firstgear.demo      / Staff@1234');
    console.log('  INSTRUCTOR -> instructor@firstgear.demo / Instructor@1234');
    console.log('  LEARNER    -> learner@firstgear.demo    / Learner@1234');

    // Demo Phase 7 finance & fleet showcase data (idempotent)
    if (demoLearnerUser.learner && demoCar) {
      const demoEnr = await prisma.enrollment.findUnique({ where: { enrollmentCode: 'ENR-DEMO-001' } });
      if (demoEnr) {
        await prisma.payment.upsert({
          where: { receiptNumber: 'RCP-DEMO-001' },
          update: {},
          create: {
            receiptNumber: 'RCP-DEMO-001',
            learnerId: demoLearnerUser.learner.id,
            enrollmentId: demoEnr.id,
            category: 'COURSE_FEE',
            method: 'UPI',
            amountInr: 5000,
            referenceNumber: 'UPI-DEMO-9911',
            status: 'COMPLETED',
            recordedById: demoStaffUser.id,
            notes: 'Partial payment towards Car + Licence course',
          },
        });
        await prisma.payment.upsert({
          where: { receiptNumber: 'RCP-DEMO-002' },
          update: {},
          create: {
            receiptNumber: 'RCP-DEMO-002',
            learnerId: demoLearnerUser.learner.id,
            enrollmentId: demoEnr.id,
            category: 'GOVT_LICENCE_FEE',
            method: 'CASH',
            amountInr: 500,
            status: 'COMPLETED',
            recordedById: demoStaffUser.id,
            notes: 'Separate government RTO fee (0% GST)',
          },
        });
        await prisma.invoice.upsert({
          where: { invoiceNumber: 'INV-DEMO-001' },
          update: {},
          create: {
            invoiceNumber: 'INV-DEMO-001',
            learnerId: demoLearnerUser.learner.id,
            enrollmentId: demoEnr.id,
            subtotalInr: 5000,
            gstRatePercent: 18,
            cgstInr: 450,
            sgstInr: 450,
            govtFeeInr: 500,
            totalAmountInr: 6400,
          },
        });
      }

      const svcCount = await prisma.vehicleServiceLog.count({ where: { vehicleId: demoCar.id } });
      if (svcCount === 0) {
        await prisma.vehicleServiceLog.create({
          data: {
            vehicleId: demoCar.id,
            serviceDate: new Date(),
            serviceType: 'Periodic Oil & Brake Check',
            workshop: 'FirstGear Auto Care',
            odometerKm: demoCar.odometerKm,
            costInr: 2800,
          },
        });
        await prisma.expense.create({
          data: {
            category: 'SERVICE',
            description: 'CAR-01 service: Periodic Oil & Brake Check',
            amountInr: 2800,
            expenseDate: new Date(),
            vehicleId: demoCar.id,
          },
        });
      }

      const fuelCount = await prisma.fuelLog.count({ where: { vehicleId: demoCar.id } });
      if (fuelCount === 0) {
        await prisma.fuelLog.create({
          data: {
            vehicleId: demoCar.id,
            fillDate: new Date(),
            litres: 25,
            costInr: 2550,
            odometerKm: demoCar.odometerKm + 20,
            station: 'IndianOil Indiranagar',
          },
        });
        await prisma.expense.create({
          data: {
            category: 'FUEL',
            description: 'CAR-01 fuel (25L)',
            amountInr: 2550,
            expenseDate: new Date(),
            vehicleId: demoCar.id,
          },
        });
      }
    }
  }

  // Optional initial admin bootstrap ONLY when explicitly provided via env vars
  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const bcrypt = require('bcrypt');
    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const existing = await prisma.user.findUnique({ where: { email: adminEmail.toLowerCase() } });

    if (!existing && adminRole) {
      const passwordHash = await bcrypt.hash(adminPassword, 12);
      await prisma.user.create({
        data: {
          roleId: adminRole.id,
          email: adminEmail.toLowerCase(),
          firstName: process.env.SEED_ADMIN_FIRST_NAME || 'System',
          lastName: process.env.SEED_ADMIN_LAST_NAME || 'Admin',
          passwordHash,
          isActive: true,
        },
      });
      console.log(`[SEED] Created bootstrap admin account: ${adminEmail.toLowerCase()}`);
    } else if (existing) {
      console.log(`[SEED] Admin account already exists: ${adminEmail.toLowerCase()}`);
    }
  } else {
    console.log(
      '[SEED] Tip: Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD in server/.env before re-running seed to create your first ADMIN user.'
    );
  }
}

main()
  .catch((err) => {
    console.error('[SEED] Error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
