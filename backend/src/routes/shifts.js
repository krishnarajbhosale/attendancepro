import express from 'express';
import mongoose from 'mongoose';
import { body } from 'express-validator';
import { validate } from '../middleware/validate.js';
import Shift from '../models/Shift.js';
import Employee from '../models/Employee.js';

const router = express.Router();

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const shiftValidation = [
  body('name').trim().notEmpty().withMessage('Shift name is required.'),
  body('startTime').matches(TIME_REGEX).withMessage('startTime must be in HH:MM (24hr) format.'),
  body('endTime').matches(TIME_REGEX).withMessage('endTime must be in HH:MM (24hr) format.'),
  body('weeklyOffs').optional().isArray().withMessage('weeklyOffs must be an array.'),
  body('weeklyOffs.*').optional().isInt({ min: 0, max: 6 }).withMessage('weeklyOffs values must be 0-6.'),
];

// GET /api/shifts — includes active-employee count per shift
router.get('/', async (req, res, next) => {
  try {
    const tenantId = req.user.tenantId;

    const [shifts, counts] = await Promise.all([
      Shift.find({ tenantId }).sort({ name: 1 }).lean(),
      Employee.aggregate([
        { $match: { tenantId: new mongoose.Types.ObjectId(String(tenantId)), isActive: true } },
        { $group: { _id: '$shiftId', count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
    const result = shifts.map((s) => ({
      ...s,
      employeeCount: countMap[String(s._id)] || 0,
    }));

    return res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/shifts
router.post('/', shiftValidation, validate, async (req, res, next) => {
  try {
    const {
      name, startTime, endTime,
      gracePeriodMins, halfDayMinutes, overtimeAfterMins, weeklyOffs,
    } = req.body;

    const shift = await Shift.create({
      tenantId: req.user.tenantId,
      name,
      startTime,
      endTime,
      ...(gracePeriodMins !== undefined && { gracePeriodMins }),
      ...(halfDayMinutes !== undefined && { halfDayMinutes }),
      ...(overtimeAfterMins !== undefined && { overtimeAfterMins }),
      ...(weeklyOffs !== undefined && { weeklyOffs }),
    });

    return res.status(201).json(shift);
  } catch (err) {
    next(err);
  }
});

// PUT /api/shifts/:id
router.put('/:id', shiftValidation, validate, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Shift not found.' });
    }

    const {
      name, startTime, endTime,
      gracePeriodMins, halfDayMinutes, overtimeAfterMins, weeklyOffs,
    } = req.body;

    const update = { name, startTime, endTime };
    if (gracePeriodMins !== undefined) update.gracePeriodMins = gracePeriodMins;
    if (halfDayMinutes !== undefined) update.halfDayMinutes = halfDayMinutes;
    if (overtimeAfterMins !== undefined) update.overtimeAfterMins = overtimeAfterMins;
    if (weeklyOffs !== undefined) update.weeklyOffs = weeklyOffs;

    const shift = await Shift.findOneAndUpdate(
      { _id: id, tenantId: req.user.tenantId },
      update,
      { new: true, runValidators: true }
    );
    if (!shift) return res.status(404).json({ error: 'Shift not found.' });

    return res.json(shift);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/shifts/:id
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(404).json({ error: 'Shift not found.' });
    }

    const assignedCount = await Employee.countDocuments({
      tenantId: req.user.tenantId,
      shiftId: id,
      isActive: true,
    });
    if (assignedCount > 0) {
      return res.status(400).json({ error: 'Cannot delete shift with assigned employees.' });
    }

    const shift = await Shift.findOneAndDelete({ _id: id, tenantId: req.user.tenantId });
    if (!shift) return res.status(404).json({ error: 'Shift not found.' });

    return res.json({ message: 'Shift deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
