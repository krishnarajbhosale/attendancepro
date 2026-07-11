import express from 'express';
import bcrypt from 'bcryptjs';
import { body, param } from 'express-validator';
import mongoose from 'mongoose';
import { validate } from '../middleware/validate.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';
import Shift from '../models/Shift.js';
import AttendanceLog from '../models/AttendanceLog.js';
import DailyAttendance from '../models/DailyAttendance.js';
import Payroll from '../models/Payroll.js';

const router = express.Router();

const makeSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

const uniqueSlug = async (base) => {
  let slug = base || 'company';
  let exists = await Tenant.findOne({ slug });
  while (exists) {
    slug = `${base}-${Math.random().toString(36).slice(2, 6)}`;
    exists = await Tenant.findOne({ slug });
  }
  return slug;
};

// GET /api/admin/dashboard — platform-wide summary for the super admin dashboard
router.get('/dashboard', async (req, res, next) => {
  try {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [totalCompanies, activeCompanies, totalEmployees, newThisMonth] =
      await Promise.all([
        Tenant.countDocuments(),
        Tenant.countDocuments({ isActive: true }),
        Employee.countDocuments({ isActive: true }),
        Tenant.countDocuments({ createdAt: { $gte: startOfMonth } }),
      ]);

    res.json({
      totalCompanies,
      activeCompanies,
      inactiveCompanies: totalCompanies - activeCompanies,
      totalEmployees,
      newThisMonth,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/tenants — all tenants, each with its live active-employee count.
// A single aggregation with a $lookup avoids an N+1 count query per tenant.
router.get('/tenants', async (req, res, next) => {
  try {
    const tenants = await Tenant.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $lookup: {
          from: 'employees',
          let: { tenantId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ['$tenantId', '$$tenantId'] },
                    { $eq: ['$isActive', true] },
                  ],
                },
              },
            },
            { $count: 'count' },
          ],
          as: 'employeeStats',
        },
      },
      {
        $addFields: {
          employeeCount: { $ifNull: [{ $arrayElemAt: ['$employeeStats.count', 0] }, 0] },
        },
      },
      { $project: { employeeStats: 0 } },
    ]);

    res.json({ tenants });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/tenants — create a tenant + its admin user
const createTenantValidation = [
  body('companyName').trim().isLength({ min: 2 }).withMessage('Company name must be at least 2 characters.'),
  body('adminName').trim().notEmpty().withMessage('Admin name is required.'),
  body('adminEmail').isEmail().withMessage('A valid admin email is required.').normalizeEmail(),
  body('adminPassword').isLength({ min: 8 }).withMessage('Admin password must be at least 8 characters.'),
];

router.post('/tenants', createTenantValidation, validate, async (req, res, next) => {
  try {
    const { companyName, adminName, adminEmail, adminPassword } = req.body;

    const existing = await User.findOne({ email: adminEmail }).select('_id').lean();
    if (existing) {
      return res.status(400).json({ error: 'A user with this email already exists.' });
    }

    const slug = await uniqueSlug(makeSlug(companyName));

    const tenant = await Tenant.create({ name: companyName, slug });

    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const adminUser = await User.create({
      name: adminName,
      email: adminEmail,
      passwordHash,
      role: 'admin',
      tenantId: tenant._id,
    });

    const safeUser = {
      id: adminUser._id,
      name: adminUser.name,
      email: adminUser.email,
      role: adminUser.role,
      tenantId: adminUser.tenantId,
      isActive: adminUser.isActive,
    };

    return res.status(201).json({ tenant, adminUser: safeUser });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/tenants/:id — toggle active status
router.patch(
  '/tenants/:id',
  [body('isActive').isBoolean().withMessage('isActive must be a boolean.')],
  validate,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid tenant id.' });
      }
      const { isActive } = req.body;

      const tenant = await Tenant.findByIdAndUpdate(id, { isActive }, { new: true });
      if (!tenant) return res.status(404).json({ error: 'Tenant not found.' });

      // When deactivating a tenant, deactivate all its users too
      if (isActive === false) {
        await User.updateMany({ tenantId: tenant._id }, { isActive: false });
      }

      return res.json(tenant);
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/admin/tenants/:id/stats
router.get('/tenants/:id/stats', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: 'Invalid tenant id.' });
    }

    const tenant = await Tenant.findById(id).lean();
    if (!tenant) return res.status(404).json({ error: 'Tenant not found.' });

    // Independent counts → run in parallel
    const [totalEmployees, activeEmployees] = await Promise.all([
      Employee.countDocuments({ tenantId: tenant._id }),
      Employee.countDocuments({ tenantId: tenant._id, isActive: true }),
    ]);

    return res.json({
      totalEmployees,
      activeEmployees,
      tenantName: tenant.name,
      createdAt: tenant.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/tenants/:id — one company + its primary admin (for the edit form)
router.get('/tenants/:id', param('id').isMongoId(), validate, async (req, res, next) => {
  try {
    const tenant = await Tenant.findById(req.params.id).lean();
    if (!tenant) return res.status(404).json({ error: 'Company not found.' });

    const admin = await User.findOne({ tenantId: tenant._id, role: 'admin' })
      .sort({ createdAt: 1 })
      .select('name email')
      .lean();

    res.json({ tenant, admin });
  } catch (err) {
    next(err);
  }
});

// PUT /api/admin/tenants/:id — edit company name, plan, and its primary admin's name/email
const editTenantValidation = [
  param('id').isMongoId().withMessage('Invalid company ID.'),
  body('companyName').trim().isLength({ min: 2 }).withMessage('Company name must be at least 2 characters.'),
  body('adminName').trim().isLength({ min: 2 }).withMessage('Admin name must be at least 2 characters.'),
  body('adminEmail').trim().isEmail().normalizeEmail().withMessage('Invalid email address.'),
  body('plan').optional().isIn(['basic', 'pro']).withMessage('Plan must be basic or pro.'),
];

router.put('/tenants/:id', editTenantValidation, validate, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { companyName, adminName, adminEmail, plan } = req.body;

    const tenant = await Tenant.findById(id);
    if (!tenant) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    // Find the primary admin (first-created admin account for this tenant)
    const adminUser = await User.findOne({ tenantId: id, role: 'admin' }).sort({ createdAt: 1 });
    if (!adminUser) {
      return res.status(404).json({ error: 'Admin account for this company not found.' });
    }

    // If email is changing, make sure no OTHER user already has it
    if (adminEmail !== adminUser.email) {
      const emailTaken = await User.findOne({
        email: adminEmail,
        _id: { $ne: adminUser._id },
      });
      if (emailTaken) {
        return res.status(409).json({ error: 'This email is already in use by another account.' });
      }
    }

    // Update tenant (slug is intentionally NEVER changed after creation —
    // it may be referenced elsewhere and changing it silently could break things)
    tenant.name = companyName;
    if (plan) tenant.plan = plan;
    await tenant.save();

    // Update admin user
    adminUser.name = adminName;
    adminUser.email = adminEmail;
    await adminUser.save();

    return res.json({
      message: 'Company updated successfully.',
      tenant: {
        id: tenant._id,
        name: tenant.name,
        slug: tenant.slug,
        plan: tenant.plan,
        isActive: tenant.isActive,
      },
      admin: {
        id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
      },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/tenants/:id — permanently delete a company + ALL its data
const deleteTenantValidation = [
  param('id').isMongoId().withMessage('Invalid company ID.'),
  body('confirmName').trim().notEmpty().withMessage('You must type the company name to confirm deletion.'),
];

router.delete('/tenants/:id', deleteTenantValidation, validate, async (req, res, next) => {
  const { id } = req.params;
  const { confirmName } = req.body;

  const tenant = await Tenant.findById(id);
  if (!tenant) {
    return res.status(404).json({ error: 'Company not found.' });
  }

  // Require exact name match (case-insensitive, trimmed) before allowing deletion.
  // Never trust the frontend's disabled button alone — this is the real safety net.
  const normalizedInput = confirmName.trim().toLowerCase();
  const normalizedActual = tenant.name.trim().toLowerCase();
  if (normalizedInput !== normalizedActual) {
    return res.status(400).json({
      error: 'Company name does not match. Deletion cancelled for your safety.',
    });
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();

    // NOTE: operations that share a single transaction session must run SEQUENTIALLY.
    // MongoDB does not allow concurrent operations on the same session — running these
    // deleteMany calls in parallel (e.g. Promise.all) intermittently throws
    // "Given transaction number N does not match any in-progress transactions".
    // These are a handful of indexed deletes, so sequential cost is negligible.
    const payrollResult = await Payroll.deleteMany({ tenantId: id }, { session });
    const dailyAttResult = await DailyAttendance.deleteMany({ tenantId: id }, { session });
    const attLogResult = await AttendanceLog.deleteMany({ tenantId: id }, { session });
    const employeeResult = await Employee.deleteMany({ tenantId: id }, { session });
    const shiftResult = await Shift.deleteMany({ tenantId: id }, { session });
    const userResult = await User.deleteMany({ tenantId: id }, { session });

    await Tenant.findByIdAndDelete(id, { session });

    await session.commitTransaction();

    return res.json({
      message: `"${tenant.name}" and all associated data have been permanently deleted.`,
      deleted: {
        employees: employeeResult.deletedCount,
        shifts: shiftResult.deletedCount,
        attendanceLogs: attLogResult.deletedCount,
        dailyAttendanceRecords: dailyAttResult.deletedCount,
        payrollRecords: payrollResult.deletedCount,
        userAccounts: userResult.deletedCount,
      },
    });
  } catch (err) {
    await session.abortTransaction();
    next(err);
  } finally {
    session.endSession();
  }
});

export default router;
