import express from 'express';
import DailyAttendance from '../models/DailyAttendance.js';
import Employee from '../models/Employee.js';

const router = express.Router();

// Local YYYY-MM-DD (matches how DailyAttendance day buckets are stored)
const toDateStr = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// GET /api/dashboard/stats
router.get('/stats', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const todayStr = toDateStr(new Date());
    const todayStart = new Date(`${todayStr}T00:00:00.000Z`);

    const baseFilter = { tenantId, date: todayStart };

    const [todayPresent, todayAbsent, todayLate, todayHalfDay, totalEmployees] =
      await Promise.all([
        DailyAttendance.countDocuments({ ...baseFilter, status: 'present' }),
        DailyAttendance.countDocuments({ ...baseFilter, status: 'absent' }),
        DailyAttendance.countDocuments({ ...baseFilter, isLate: true }),
        DailyAttendance.countDocuments({ ...baseFilter, status: 'half_day' }),
        Employee.countDocuments({ tenantId, isActive: true }),
      ]);

    return res.json({
      todayPresent,
      todayAbsent,
      todayLate,
      todayHalfDay,
      totalEmployees,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/dashboard/monthly-trend?month=&year=
router.get('/monthly-trend', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;
    const now = new Date();
    const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
    const year = parseInt(req.query.year, 10) || now.getFullYear();

    if (month < 1 || month > 12) {
      return res.status(400).json({ error: 'A valid month (1-12) is required.' });
    }

    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month - 1, daysInMonth, 23, 59, 59);

    const records = await DailyAttendance.find({
      tenantId,
      date: { $gte: startDate, $lte: endDate },
    }).select('date status').lean();

    // Bucket by day-of-month
    const trend = Array.from({ length: daysInMonth }, (_, i) => ({
      date: `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
      present: 0,
      absent: 0,
      halfDay: 0,
    }));

    for (const r of records) {
      const day = new Date(r.date).getUTCDate();
      const bucket = trend[day - 1];
      if (!bucket) continue;
      if (r.status === 'present') bucket.present++;
      else if (r.status === 'absent') bucket.absent++;
      else if (r.status === 'half_day') bucket.halfDay++;
    }

    return res.json(trend);
  } catch (err) {
    next(err);
  }
});

export default router;
