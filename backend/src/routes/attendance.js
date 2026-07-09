import express from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { body, query } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { uploadLimiter } from '../middleware/rateLimiters.js';
import { parseAttendanceFile } from '../services/attlogParser.js';
import { processAttendanceForDate } from '../services/attendanceEngine.js';
import AttendanceLog from '../models/AttendanceLog.js';
import DailyAttendance from '../models/DailyAttendance.js';
import Employee from '../models/Employee.js';

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${uuidv4()}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowed = ['.dat', '.txt', '.csv'];
    if (allowed.includes(ext)) cb(null, true);
    else cb(new Error('Only .dat, .txt and .csv files are allowed.'));
  }
});

const dateValidation = [
  query('date').optional().isISO8601().withMessage('Date must be in YYYY-MM-DD format.'),
  query('month').optional().isInt({ min: 1, max: 12 }).withMessage('Month must be 1-12.'),
  query('year').optional().isInt({ min: 2000, max: 2100 }).withMessage('Invalid year.'),
];

// Format a punchTime back to its local YYYY-MM-DD (matches how the parser built it)
const toDateStr = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

// POST /api/attendance/import — accepts .dat/.txt (eSSL, ZKTeco) and .csv (Hikvision etc.)
router.post('/import', uploadLimiter, upload.single('attlog'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded. Use field name "attlog".' });
  }

  const filePath = req.file.path;
  try {
    const tenantId = req.user.tenantId;

    const content = fs.readFileSync(filePath);
    const parsed = parseAttendanceFile(content);
    const totalPunches = parsed.length;

    // Build set of valid employee codes for this tenant
    const employees = await Employee.find({ tenantId }).select('employeeCode').lean();
    const validCodes = new Set(employees.map((e) => e.employeeCode));

    const matched = [];
    const unmatchedSet = new Set();
    for (const rec of parsed) {
      if (validCodes.has(rec.employeeCode)) {
        matched.push({
          tenantId,
          employeeCode: rec.employeeCode,
          punchTime: rec.punchTime,
          punchType: rec.punchType,
          source: 'device',
        });
      } else {
        unmatchedSet.add(rec.employeeCode);
      }
    }

    // Bulk insert; ordered:false skips duplicates without aborting the whole batch
    let insertedCount = 0;
    if (matched.length > 0) {
      try {
        const inserted = await AttendanceLog.insertMany(matched, { ordered: false });
        insertedCount = inserted.length;
      } catch (err) {
        // Duplicate key errors (11000) are expected on re-import — ignore them.
        if (err.code !== 11000 && !err.message?.includes('E11000')) throw err;
        insertedCount = err.insertedDocs?.length
          ?? matched.length - (err.writeErrors?.length || 0);
      }
    }

    // Unique dates from matched records
    const dateSet = new Set(matched.map((r) => toDateStr(r.punchTime)));
    const datesProcessed = [...dateSet].sort();

    for (const dateStr of datesProcessed) {
      await processAttendanceForDate(tenantId, dateStr);
    }

    return res.json({
      totalPunches,
      matchedPunches: matched.length,
      newPunches: insertedCount,
      duplicatePunches: matched.length - insertedCount,
      unmatchedCodes: [...unmatchedSet],
      datesProcessed,
      message: 'Import successful',
    });
  } catch (err) {
    next(err);
  } finally {
    // Always remove the uploaded file from disk
    fs.unlink(filePath, () => {});
  }
});

// GET /api/attendance/daily?date=YYYY-MM-DD&page=&limit=
router.get('/daily', dateValidation, validate, async (req, res, next) => {
  try {
    const dateStr = req.query.date || toDateStr(new Date());
    const dayStart = new Date(`${dateStr}T00:00:00.000Z`);

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
    const skip = (page - 1) * limit;

    const filter = { tenantId: req.user.tenantId, date: dayStart };

    const [records, total] = await Promise.all([
      DailyAttendance.find(filter)
        .populate('employeeId', 'name employeeCode department')
        .sort({ employeeId: 1 }) // stable order so pages never overlap
        .skip(skip)
        .limit(limit)
        .lean(),
      DailyAttendance.countDocuments(filter),
    ]);

    // Alphabetical display order within the page
    records.sort((a, b) => {
      const an = a.employeeId?.name || '';
      const bn = b.employeeId?.name || '';
      return an.localeCompare(bn);
    });

    return res.json({
      data: records,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance/monthly?month=&year=&employeeId=
router.get('/monthly', dateValidation, validate, async (req, res, next) => {
  try {
    const { month, year, employeeId } = req.query;
    if (!month || !year || !employeeId) {
      return res.status(400).json({ error: 'month, year and employeeId are required.' });
    }
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ error: 'Invalid employeeId.' });
    }

    const m = parseInt(month, 10);
    const y = parseInt(year, 10);
    if (isNaN(m) || isNaN(y) || m < 1 || m > 12) {
      return res.status(400).json({ error: 'Invalid month or year.' });
    }

    const monthStart = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
    const monthEnd = new Date(Date.UTC(y, m, 1, 0, 0, 0, 0));

    const records = await DailyAttendance.find({
      tenantId: req.user.tenantId,
      employeeId,
      date: { $gte: monthStart, $lt: monthEnd },
    }).sort({ date: 1 }).lean();

    const summary = {
      presentDays: 0,
      absentDays: 0,
      halfDays: 0,
      lateDays: 0,
      overtimeMinutes: 0,
    };
    for (const r of records) {
      if (r.status === 'present') summary.presentDays++;
      else if (r.status === 'absent') summary.absentDays++;
      else if (r.status === 'half_day') summary.halfDays++;
      if (r.isLate) summary.lateDays++;
      summary.overtimeMinutes += r.overtimeMinutes || 0;
    }

    return res.json({ records, summary });
  } catch (err) {
    next(err);
  }
});

// PUT /api/attendance/:id — manual correction
router.put(
  '/:id',
  [
    body('status')
      .optional()
      .isIn(['present', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off'])
      .withMessage('Invalid status.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(404).json({ error: 'Attendance record not found.' });
      }

      const record = await DailyAttendance.findOne({
        _id: id,
        tenantId: req.user.tenantId,
      });
      if (!record) return res.status(404).json({ error: 'Attendance record not found.' });

      const { status, checkIn, checkOut, remarks } = req.body;

      if (status !== undefined) record.status = status;
      if (checkIn !== undefined) record.checkIn = checkIn ? new Date(checkIn) : null;
      if (checkOut !== undefined) record.checkOut = checkOut ? new Date(checkOut) : null;
      if (remarks !== undefined) record.remarks = remarks;

      // Recalculate workedMinutes when both punches are present
      if (record.checkIn && record.checkOut) {
        record.workedMinutes = Math.floor((record.checkOut - record.checkIn) / 60000);
      }

      record.isManual = true;
      await record.save();

      return res.json(record);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/attendance/manual — create a manual record
router.post(
  '/manual',
  [
    body('employeeId').isMongoId().withMessage('A valid employeeId is required.'),
    body('date').isISO8601().withMessage('A valid date is required.'),
    body('status')
      .isIn(['present', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off'])
      .withMessage('A valid status is required.'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const tenantId = req.user.tenantId;
      const { employeeId, date, status, checkIn, checkOut, remarks } = req.body;

      // Employee must belong to this tenant
      const employee = await Employee.findOne({ _id: employeeId, tenantId }).select('_id').lean();
      if (!employee) {
        return res.status(400).json({ error: 'Invalid employee for this company.' });
      }

      const dateStr = toDateStr(new Date(date));
      const dayStart = new Date(`${dateStr}T00:00:00.000Z`);

      const ci = checkIn ? new Date(checkIn) : null;
      const co = checkOut ? new Date(checkOut) : null;
      const workedMinutes = ci && co ? Math.floor((co - ci) / 60000) : 0;

      const record = await DailyAttendance.findOneAndUpdate(
        { tenantId, employeeId, date: dayStart },
        {
          tenantId,
          employeeId,
          date: dayStart,
          status,
          checkIn: ci,
          checkOut: co,
          workedMinutes,
          remarks: remarks || '',
          isManual: true,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      return res.status(201).json(record);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
