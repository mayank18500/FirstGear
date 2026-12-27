const crypto = require('crypto');
const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { recordAuditLog } = require('./audit.service');

const SKILL_FIELDS = [
  'clutchControl',
  'steeringControl',
  'brakingSmoothness',
  'laneDiscipline',
  'parkingSkill',
  'trafficAwareness',
  'roadSignCompliance',
];

const computeOverallScore = (payload) => {
  const total = SKILL_FIELDS.reduce((sum, key) => sum + Number(payload[key]), 0);
  return Number((total / SKILL_FIELDS.length).toFixed(2));
};

const computeSkillAverages = (assessments) => {
  if (!assessments.length) {
    return {
      overallAverage: null,
      readyForTest: false,
      skills: SKILL_FIELDS.reduce((acc, k) => {
        acc[k] = null;
        return acc;
      }, {}),
    };
  }

  const skills = {};
  for (const field of SKILL_FIELDS) {
    const sum = assessments.reduce((acc, a) => acc + Number(a[field]), 0);
    skills[field] = Number((sum / assessments.length).toFixed(2));
  }

  const overallAverage = Number(
    (
      assessments.reduce((acc, a) => acc + Number(a.overallScore), 0) / assessments.length
    ).toFixed(2)
  );

  return {
    overallAverage,
    readyForTest: Boolean(assessments[0]?.readyForTest),
    skills,
  };
};

const upsertLessonAssessment = async ({ lessonId, payload, requester, ipAddress }) => {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    include: { instructor: true },
  });

  if (!lesson) {
    throw new AppError('Lesson not found.', 404, 'LESSON_NOT_FOUND');
  }

  const role = requester.role.name;
  if (role === 'INSTRUCTOR' && lesson.instructor.userId !== requester.id) {
    throw new AppError('You can only assess lessons assigned to you.', 403, 'FORBIDDEN');
  }

  const overallScore = computeOverallScore(payload);

  const assessment = await prisma.lessonAssessment.upsert({
    where: { lessonId: lesson.id },
    create: {
      lessonId: lesson.id,
      learnerId: lesson.learnerId,
      instructorId: lesson.instructorId,
      clutchControl: payload.clutchControl,
      steeringControl: payload.steeringControl,
      brakingSmoothness: payload.brakingSmoothness,
      laneDiscipline: payload.laneDiscipline,
      parkingSkill: payload.parkingSkill,
      trafficAwareness: payload.trafficAwareness,
      roadSignCompliance: payload.roadSignCompliance,
      overallScore,
      readyForTest: Boolean(payload.readyForTest),
      feedback: payload.feedback || null,
      homework: payload.homework || null,
    },
    update: {
      clutchControl: payload.clutchControl,
      steeringControl: payload.steeringControl,
      brakingSmoothness: payload.brakingSmoothness,
      laneDiscipline: payload.laneDiscipline,
      parkingSkill: payload.parkingSkill,
      trafficAwareness: payload.trafficAwareness,
      roadSignCompliance: payload.roadSignCompliance,
      overallScore,
      readyForTest: Boolean(payload.readyForTest),
      feedback: payload.feedback || null,
      homework: payload.homework || null,
    },
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'LESSON_ASSESSMENT_SAVE',
    entityType: 'LessonAssessment',
    entityId: assessment.id,
    metadata: { lessonId: lesson.id, overallScore, readyForTest: assessment.readyForTest },
    ipAddress,
  });

  return {
    ...assessment,
    overallScore: Number(assessment.overallScore),
  };
};

const buildLearnerProgressSummary = async (learnerId) => {
  const learner = await prisma.learner.findUnique({
    where: { id: learnerId },
    select: {
      id: true,
      learnerCode: true,
      status: true,
      parentAccessEnabled: true,
      parentEmail: true,
      parentShareToken: true,
      user: { select: { id: true, firstName: true, lastName: true } },
      enrollments: {
        orderBy: { enrolledAt: 'desc' },
        select: {
          id: true,
          enrollmentCode: true,
          status: true,
          lessonsTotal: true,
          lessonsUsed: true,
          simulatorSessionsTotal: true,
          simulatorSessionsUsed: true,
          course: { select: { name: true, code: true, vehicleCategory: true } },
        },
      },
      assessments: {
        orderBy: { createdAt: 'desc' },
        include: {
          lesson: { select: { lessonCode: true, scheduledStart: true } },
          instructor: {
            select: { user: { select: { firstName: true, lastName: true } } },
          },
        },
      },
      theoryTestAttempts: {
        orderBy: { submittedAt: 'desc' },
        take: 10,
        select: {
          id: true,
          totalQuestions: true,
          correctAnswers: true,
          scorePercent: true,
          passed: true,
          submittedAt: true,
        },
      },
    },
  });

  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const skillSummary = computeSkillAverages(learner.assessments);

  return {
    learner: {
      id: learner.id,
      learnerCode: learner.learnerCode,
      fullName: `${learner.user.firstName} ${learner.user.lastName}`.trim(),
      status: learner.status,
      parentAccessEnabled: learner.parentAccessEnabled,
      parentEmail: learner.parentEmail,
      parentShareToken: learner.parentShareToken,
    },
    enrollments: learner.enrollments.map((e) => ({
      ...e,
      completionPercent:
        e.lessonsTotal > 0 ? Math.min(100, Math.round((e.lessonsUsed / e.lessonsTotal) * 100)) : 0,
    })),
    skillSummary,
    assessments: learner.assessments.map((a) => ({
      id: a.id,
      lessonId: a.lessonId,
      lessonCode: a.lesson.lessonCode,
      lessonDate: a.lesson.scheduledStart,
      instructorName: `${a.instructor.user.firstName} ${a.instructor.user.lastName}`.trim(),
      clutchControl: a.clutchControl,
      steeringControl: a.steeringControl,
      brakingSmoothness: a.brakingSmoothness,
      laneDiscipline: a.laneDiscipline,
      parkingSkill: a.parkingSkill,
      trafficAwareness: a.trafficAwareness,
      roadSignCompliance: a.roadSignCompliance,
      overallScore: Number(a.overallScore),
      readyForTest: a.readyForTest,
      feedback: a.feedback,
      homework: a.homework,
      createdAt: a.createdAt,
    })),
    theoryAttempts: learner.theoryTestAttempts.map((t) => ({
      ...t,
      scorePercent: Number(t.scorePercent),
    })),
  };
};

const getLearnerProgress = async ({ learnerId, requester }) => {
  const learner = await prisma.learner.findUnique({
    where: { id: learnerId },
    select: { id: true, userId: true },
  });
  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const role = requester.role.name;
  if (role === 'LEARNER' && learner.userId !== requester.id) {
    throw new AppError('You can only view your own progress.', 403, 'FORBIDDEN');
  }
  if (role === 'INSTRUCTOR') {
    if (!requester.instructor?.id) {
      throw new AppError('You can only view progress for learners assigned to you.', 403, 'FORBIDDEN');
    }
    const assigned = await prisma.lesson.findFirst({
      where: { learnerId, instructorId: requester.instructor.id },
      select: { id: true },
    });
    if (!assigned) {
      throw new AppError('You can only view progress for learners assigned to you.', 403, 'FORBIDDEN');
    }
  }

  return buildLearnerProgressSummary(learnerId);
};

const updateParentAccess = async ({ learnerId, payload, requester, ipAddress }) => {
  const learner = await prisma.learner.findUnique({ where: { id: learnerId } });
  if (!learner) {
    throw new AppError('Learner not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const role = requester.role.name;
  if (role === 'LEARNER' && learner.userId !== requester.id) {
    throw new AppError('You can only manage parent access for your own profile.', 403, 'FORBIDDEN');
  }

  let nextToken = learner.parentShareToken;
  if (!payload.enabled) {
    nextToken = null;
  } else if (!nextToken || payload.regenerateToken) {
    nextToken = crypto.randomBytes(24).toString('hex');
  }

  const updated = await prisma.learner.update({
    where: { id: learnerId },
    data: {
      parentAccessEnabled: payload.enabled,
      ...(payload.parentEmail !== undefined ? { parentEmail: payload.parentEmail || null } : {}),
      parentShareToken: nextToken,
    },
    select: {
      id: true,
      parentAccessEnabled: true,
      parentEmail: true,
      parentShareToken: true,
    },
  });

  await recordAuditLog({
    actorId: requester.id,
    action: 'PARENT_ACCESS_UPDATE',
    entityType: 'Learner',
    entityId: learnerId,
    metadata: { enabled: payload.enabled },
    ipAddress,
  });

  return updated;
};

const getParentViewByToken = async (shareToken) => {
  const learner = await prisma.learner.findFirst({
    where: {
      parentShareToken: shareToken,
      parentAccessEnabled: true,
    },
    select: { id: true },
  });

  if (!learner) {
    throw new AppError('Parent progress link is invalid or has been disabled.', 404, 'LINK_INVALID');
  }

  const summary = await buildLearnerProgressSummary(learner.id);
  // Strip private management fields for read-only parent share view
  return {
    learner: {
      learnerCode: summary.learner.learnerCode,
      fullName: summary.learner.fullName,
      status: summary.learner.status,
    },
    enrollments: summary.enrollments,
    skillSummary: summary.skillSummary,
    assessments: summary.assessments,
    theoryAttempts: summary.theoryAttempts,
  };
};

module.exports = {
  upsertLessonAssessment,
  getLearnerProgress,
  updateParentAccess,
  getParentViewByToken,
};
