import express from 'express';
import mongoose from 'mongoose';
import { query } from 'express-validator';
import { validate } from '../middleware/validate.js';
import { generatePayrollForEmployee } from '../services/salaryEngine.js';
import { finalizeMonthAttendance } from '../services/attendanceEngine.js';
import { generatePayslipPDF } from '../services/pdfService.js';
import Payroll from '../models/Payroll.js';
import Employee from '../models/Employee.js';

const router = express.Router();

const payrollValidation = [
  query('month').isInt({ min: 1, max: 12 }).withMessage('Month must be 1-12.'),
  query('year').isInt({ min: 2000, max: 2100 }).withMessage('Invalid year.'),
];

const parseMonthYear = (req, res) => {
  const month = parseInt(req.query.month, 10);
  const year = parseInt(req.query.year, 10);
  if (isNaN(month) || month < 1 || month > 12) {
    res.status(400).json({ error: 'A valid month (1-12) is required.' });
    return null;
  }
  if (isNaN(year) || year < 1000 || year > 9999) {
    res.status(400).json({ error: 'A valid 4-digit year is required.' });
    return null;
  }
  return { month, year };
};

// POST /api/payroll/generate?month=&year=
router.post('/generate', payrollValidation, validate, async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;
    const tenantId = req.user.tenantId;

    // STEP 1: Fill missing attendance records (weekly_off / absent) for the month.
    // Without this, days with no punch data would silently vanish from payroll.
    const attendanceRecordsFilled = await finalizeMonthAttendance(tenantId, month, year);

    // STEP 2: Generate payroll for every active employee in parallel
    const employees = await Employee.find({ tenantId, isActive: true })
      .select('name')
      .lean();

    const results = await Promise.allSettled(
      employees.map((emp) => generatePayrollForEmployee(tenantId, emp._id, month, year))
    );

    let generated = 0;
    const skipped = [];
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        generated++;
      } else {
        skipped.push({
          employeeId: employees[i]._id,
          name: employees[i].name,
          reason: r.reason?.message || 'Unknown error',
        });
      }
    });

    return res.json({
      message: 'Payroll generated successfully.',
      attendanceRecordsFilled,
      generated,
      skipped,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/payroll?month=&year=&page=&limit=
router.get('/', payrollValidation, validate, async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
    const skip = (page - 1) * limit;

    const filter = { tenantId: req.user.tenantId, month, year };

    const [records, total] = await Promise.all([
      Payroll.find(filter)
        .populate('employeeId', 'name employeeCode department designation')
        .sort({ employeeId: 1 }) // stable order so pages never overlap
        .skip(skip)
        .limit(limit)
        .lean(),
      Payroll.countDocuments(filter),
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

// PATCH /api/payroll/:id/finalize
router.patch('/:id/finalize', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Payroll record not found.' });
    }

    const payroll = await Payroll.findOne({ _id: id, tenantId: req.user.tenantId });
    if (!payroll) return res.status(404).json({ error: 'Payroll record not found.' });

    if (payroll.status === 'finalized') {
      return res.status(400).json({ error: 'Already finalized' });
    }

    payroll.status = 'finalized';
    payroll.finalizedAt = new Date();
    await payroll.save();

    return res.json(payroll);
  } catch (err) {
    next(err);
  }
});

// GET /api/payroll/:id/payslip
router.get('/:id/payslip', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Payroll record not found.' });
    }

    const payroll = await Payroll.findOne({ _id: id, tenantId: req.user.tenantId })
      .populate('employeeId')
      .populate('tenantId')
      .lean();
    if (!payroll) return res.status(404).json({ error: 'Payroll record not found.' });

    const employee = payroll.employeeId;
    const tenant = payroll.tenantId;
    if (!employee || !tenant) {
      return res.status(404).json({ error: 'Related employee or tenant not found.' });
    }

    const pdfBuffer = await generatePayslipPDF(payroll, employee, tenant);

    const safeName = String(employee.name).replace(/[^a-zA-Z0-9]/g, '_');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="payslip-${safeName}-${payroll.month}-${payroll.year}.pdf"`
    );

    return res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// GET /api/payroll/:employeeId?month=&year=
router.get('/:employeeId', payrollValidation, validate, async (req, res, next) => {
  try {
    const { employeeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(404).json({ error: 'Payroll record not found.' });
    }

    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;

    const payroll = await Payroll.findOne({
      tenantId: req.user.tenantId,
      employeeId,
      month,
      year,
    })
      .populate('employeeId', 'name employeeCode department designation')
      .lean();

    if (!payroll) return res.status(404).json({ error: 'Payroll record not found.' });

    return res.json(payroll);
  } catch (err) {
    next(err);
  }
});

export default router;
