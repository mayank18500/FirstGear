// FirstGear Scheduling Business Rules (Indian Standard Time +05:30 by default)
const SCHOOL_TIMEZONE = process.env.SCHOOL_TIMEZONE || 'Asia/Kolkata';
const OPERATING_START_MINUTES = 6 * 60; // 06:00 AM
const OPERATING_END_MINUTES = 20 * 60; // 08:00 PM
const LATE_CANCEL_WINDOW_MS = 3 * 60 * 60 * 1000; // 3 hours

const getLocalTimeParts = (date, timeZone = SCHOOL_TIMEZONE) => {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(date).reduce((acc, p) => {
    acc[p.type] = p.value;
    return acc;
  }, {});

  const hour = Number(parts.hour === '24' ? '0' : parts.hour);
  const minute = Number(parts.minute);
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    minutesFromMidnight: hour * 60 + minute,
    hhmm: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
  };
};

const parseHHMMToMinutes = (hhmm) => {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return h * 60 + m;
};

const isWithinOperatingHours = (startDate, endDate) => {
  const start = getLocalTimeParts(startDate);
  const end = getLocalTimeParts(endDate);

  // Lesson must start and finish on the same local day within 06:00 - 20:00
  if (start.dateKey !== end.dateKey) return false;
  return (
    start.minutesFromMidnight >= OPERATING_START_MINUTES &&
    end.minutesFromMidnight <= OPERATING_END_MINUTES &&
    end.minutesFromMidnight > start.minutesFromMidnight
  );
};

const isWithinInstructorShift = (startDate, endDate, shiftStart, shiftEnd) => {
  const start = getLocalTimeParts(startDate);
  const end = getLocalTimeParts(endDate);
  if (start.dateKey !== end.dateKey) return false;

  const shiftStartMin = parseHHMMToMinutes(shiftStart);
  const shiftEndMin = parseHHMMToMinutes(shiftEnd);
  return start.minutesFromMidnight >= shiftStartMin && end.minutesFromMidnight <= shiftEndMin;
};

const resolveLessonDurationMinutes = (course) => {
  if (course.isPerLesson || course.code === 'REFRESHER') return 60;
  if (course.vehicleCategory === 'TWO_WHEELER') return 30;
  return course.lessonDurationMinutes || 45;
};

const resolveRequiredVehicleType = (course) => {
  return course.vehicleCategory === 'TWO_WHEELER' ? 'SCOOTER' : 'CAR';
};

const isLateCancellation = (scheduledStart, now = new Date()) => {
  const diffMs = new Date(scheduledStart).getTime() - now.getTime();
  return diffMs < LATE_CANCEL_WINDOW_MS;
};

const getDayBoundsUtc = (dateStr) => {
  // Default IST (+05:30) day window so date queries align with operating hours
  const start = new Date(`${dateStr}T00:00:00+05:30`);
  const end = new Date(`${dateStr}T23:59:59.999+05:30`);
  return { start, end };
};

module.exports = {
  SCHOOL_TIMEZONE,
  OPERATING_START_MINUTES,
  OPERATING_END_MINUTES,
  LATE_CANCEL_WINDOW_MS,
  getLocalTimeParts,
  parseHHMMToMinutes,
  isWithinOperatingHours,
  isWithinInstructorShift,
  resolveLessonDurationMinutes,
  resolveRequiredVehicleType,
  isLateCancellation,
  getDayBoundsUtc,
};
