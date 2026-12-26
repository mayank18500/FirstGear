const express = require('express');
const healthRoutes = require('./health.routes');
const authRoutes = require('./auth.routes');
const adminRoutes = require('./admin.routes');
const courseRoutes = require('./course.routes');
const enquiryRoutes = require('./enquiry.routes');
const learnerRoutes = require('./learner.routes');
const enrollmentRoutes = require('./enrollment.routes');
const documentRoutes = require('./document.routes');
const instructorRoutes = require('./instructor.routes');
const vehicleRoutes = require('./vehicle.routes');
const lessonRoutes = require('./lesson.routes');
const progressRoutes = require('./progress.routes');
const theoryRoutes = require('./theory.routes');
const licenceRoutes = require('./licence.routes');
const financeRoutes = require('./finance.routes');
const fleetRoutes = require('./fleet.routes');
const analyticsRoutes = require('./analytics.routes');
const { sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', (req, res) => {
  return sendSuccess(res, {
    message: 'Welcome to the FirstGear Driving School Management API',
    data: {
      name: 'FirstGear API',
      version: '1.0.0',
      phase: 'Phase 8 - Complete Driving School Management System',
      endpoints: {
        health: '/api/health',
        auth: '/api/auth',
        courses: '/api/courses',
        enquiries: '/api/enquiries',
        learners: '/api/learners',
        enrollments: '/api/enrollments',
        documents: '/api/documents',
        instructors: '/api/instructors',
        vehicles: '/api/vehicles',
        lessons: '/api/lessons',
        progress: '/api/progress',
        theory: '/api/theory',
        licences: '/api/licences',
        finance: '/api/finance',
        fleet: '/api/fleet',
        analytics: '/api/analytics',
        adminUsers: '/api/admin/users',
      },
    },
  });
});

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/courses', courseRoutes);
router.use('/enquiries', enquiryRoutes);
router.use('/learners', learnerRoutes);
router.use('/enrollments', enrollmentRoutes);
router.use('/documents', documentRoutes);
router.use('/instructors', instructorRoutes);
router.use('/vehicles', vehicleRoutes);
router.use('/lessons', lessonRoutes);
router.use('/progress', progressRoutes);
router.use('/theory', theoryRoutes);
router.use('/licences', licenceRoutes);
router.use('/finance', financeRoutes);
router.use('/fleet', fleetRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
