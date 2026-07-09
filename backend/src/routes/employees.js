import express from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import { validate } from '../middleware/validate.js';
import Employee from '../models/Employee.js';
import Shift from '../models/Shift.js';

const router = express.Router();

const employeeValidation = [
  body('employeeCode').trim().notEmpty().withMessage('Employee code is required.'),
  body('name').trim().notEmpty().withMessage('Name is required.'),
  body('shiftId').isMongoId().withMessage('A valid shift is required.'),
  body('salaryType').isIn(['monthly', 'daily']).withMessage("Salary type must be 'monthly' or 'daily'."),
  body('monthlySalary')
    .if(body('salaryType').equals('monthly'))
    .isFloat({ gt: 0 })
    .withMessage('Monthly salary must be greater than 0.'),
  body('dailyRate')
    .if(body('salaryType').equals('daily'))
    .isFloat({ gt: 0 })
    .withMessage('Daily rate must be greater than 0.'),
  body('joinDate').isISO8601().withMessage('A valid join date is required.'),
];

// GET /api/employees?search=&department=&isActive=true&page=&limit=
router.get('/', async (req, res, next) => {
  try {
    const { search, department, isActive } = req.query;
    const filter = { tenantId: req.user.tenantId };

    if (department) filter.department = department;
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { employeeCode: { $regex: search, $options: 'i' } },
      ];
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, parseInt(req.query.limit, 10) || 50);
    const skip = (page - 1) * limit;

    const [employees, total] = await Promise.all([
      Employee.find(filter)
        .populate('shiftId', 'name startTime endTime')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Employee.countDocuments(filter),
    ]);

    return res.json({
      data: employees,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/employees
router.post('/', employeeValidation, validate, async (req, res, next) => {
  try {
    const {
      employeeCode, name, phone, department, designation,
      shiftId, salaryType, monthlySalary, dailyRate, overtimeRatePerHour, joinDate,
    } = req.body;

    // Shift must belong to this tenant
    const shift = await Shift.findOne({ _id: shiftId, tenantId: req.user.tenantId })
      .select('_id')
      .lean();
    if (!shift) {
      return res.status(400).json({ error: 'Invalid shift for this company.' });
    }

    const employee = await Employee.create({
      tenantId: req.user.tenantId,
      employeeCode,
      name,
      phone,
      department,
      designation,
      shiftId,
      salaryType,
      monthlySalary: salaryType === 'monthly' ? monthlySalary : 0,
      dailyRate: salaryType === 'daily' ? dailyRate : 0,
      overtimeRatePerHour: overtimeRatePerHour || 0,
      joinDate,
    });

    return res.status(201).json(employee);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ error: 'An employee with this code already exists.' });
    }
    next(err);
  }
});

// GET /api/employees/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const employee = await Employee.findOne({ _id: id, tenantId: req.user.tenantId })
      .populate('shiftId')
      .lean();
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    return res.json(employee);
  } catch (err) {
    next(err);
  }
});

// PUT /api/employees/:id
router.put('/:id', employeeValidation, validate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const {
      name, phone, department, designation,
      shiftId, salaryType, monthlySalary, dailyRate, overtimeRatePerHour, joinDate,
    } = req.body;

    // Shift must belong to this tenant
    const shift = await Shift.findOne({ _id: shiftId, tenantId: req.user.tenantId })
      .select('_id')
      .lean();
    if (!shift) {
      return res.status(400).json({ error: 'Invalid shift for this company.' });
    }

    // employeeCode is intentionally NOT updatable (device ID — changing breaks history)
    const update = {
      name,
      phone,
      department,
      designation,
      shiftId,
      salaryType,
      monthlySalary: salaryType === 'monthly' ? monthlySalary : 0,
      dailyRate: salaryType === 'daily' ? dailyRate : 0,
      overtimeRatePerHour: overtimeRatePerHour || 0,
      joinDate,
    };

    const employee = await Employee.findOneAndUpdate(
      { _id: id, tenantId: req.user.tenantId },
      update,
      { new: true, runValidators: true }
    ).populate('shiftId');

    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    return res.json(employee);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/employees/:id/deactivate
router.patch('/:id/deactivate', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Employee not found.' });
    }

    const employee = await Employee.findOneAndUpdate(
      { _id: id, tenantId: req.user.tenantId },
      { isActive: false },
      { new: true }
    );
    if (!employee) return res.status(404).json({ error: 'Employee not found.' });

    return res.json({ message: 'Employee deactivated successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
