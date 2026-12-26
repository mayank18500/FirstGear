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
const { sendSuccess } = require('../utils/apiResponse');

const router = express.Router();

router.get('/', (req, res) => {
  return sendSuccess(res, {
    message: 'Welcome to the FirstGear Driving School Management API',
    data: {
      name: 'FirstGear API',
      version: '1.0.0',
      phase: 'Phase 4 - Instructor, Vehicle & Scheduling Management',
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
router.use('/admin', adminRoutes);

module.exports = router;
