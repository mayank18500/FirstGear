const prisma = require('../config/prisma');
const AppError = require('../utils/appError');
const { recordAuditLog } = require('./audit.service');

const PASS_THRESHOLD_PERCENT = 70;

const getQuizQuestions = async ({ category, limit = 10 }) => {
  const where = {
    isActive: true,
    ...(category ? { category } : {}),
  };

  // NEVER return correctIndex or explanation before submission
  const questions = await prisma.theoryQuestion.findMany({
    where,
    select: {
      id: true,
      code: true,
      category: true,
      difficulty: true,
      questionText: true,
      options: true,
      signTag: true,
    },
  });

  // Shuffle deterministically-safe via Math.random() for practice variety
  const shuffled = [...questions].sort(() => Math.random() - 0.5).slice(0, limit);
  return {
    passThresholdPercent: PASS_THRESHOLD_PERCENT,
    questions: shuffled,
  };
};

const submitTheoryTest = async ({ learnerId, answers, actorId, ipAddress }) => {
  const learner = await prisma.learner.findUnique({ where: { id: learnerId } });
  if (!learner) {
    throw new AppError('Learner profile not found.', 404, 'LEARNER_NOT_FOUND');
  }

  const questionIds = [...new Set(answers.map((a) => a.questionId))];
  const questions = await prisma.theoryQuestion.findMany({
    where: { id: { in: questionIds }, isActive: true },
  });

  if (questions.length === 0) {
    throw new AppError('No valid questions found for submission.', 400, 'INVALID_SUBMISSION');
  }

  const qMap = new Map(questions.map((q) => [q.id, q]));
  let correctCount = 0;
  const graded = [];

  for (const item of answers) {
    const q = qMap.get(item.questionId);
    if (!q) continue;
    const isCorrect = item.selectedIndex === q.correctIndex;
    if (isCorrect) correctCount += 1;
    graded.push({
      questionId: q.id,
      code: q.code,
      questionText: q.questionText,
      options: q.options,
      selectedIndex: item.selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const totalQuestions = graded.length;
  const scorePercent = Number(((correctCount / totalQuestions) * 100).toFixed(2));
  const passed = scorePercent >= PASS_THRESHOLD_PERCENT;

  const attempt = await prisma.theoryTestAttempt.create({
    data: {
      learnerId,
      totalQuestions,
      correctAnswers: correctCount,
      scorePercent,
      passed,
      answers: graded,
    },
  });

  await recordAuditLog({
    actorId,
    action: 'THEORY_TEST_SUBMIT',
    entityType: 'TheoryTestAttempt',
    entityId: attempt.id,
    metadata: { totalQuestions, correctAnswers: correctCount, scorePercent, passed },
    ipAddress,
  });

  return {
    ...attempt,
    scorePercent: Number(attempt.scorePercent),
    passThresholdPercent: PASS_THRESHOLD_PERCENT,
  };
};

const listMyAttempts = async (learnerId) => {
  const attempts = await prisma.theoryTestAttempt.findMany({
    where: { learnerId },
    orderBy: { submittedAt: 'desc' },
    take: 20,
    select: {
      id: true,
      totalQuestions: true,
      correctAnswers: true,
      scorePercent: true,
      passed: true,
      submittedAt: true,
    },
  });

  return attempts.map((a) => ({
    ...a,
    scorePercent: Number(a.scorePercent),
  }));
};

module.exports = {
  PASS_THRESHOLD_PERCENT,
  getQuizQuestions,
  submitTheoryTest,
  listMyAttempts,
};
