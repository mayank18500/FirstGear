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

  console.log('[SEED] Complete! Seeded 4 roles, 4 courses, 12 dual-control cars, and 6 scooters.');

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
