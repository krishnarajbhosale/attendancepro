import express from 'express';
import bcrypt from 'bcryptjs';
import { body } from 'express-validator';
import mongoose from 'mongoose';
import { validate } from '../middleware/validate.js';
import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import Employee from '../models/Employee.js';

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

// GET /api/admin/tenants — all tenants with active employee counts
router.get('/tenants', async (req, res, next) => {
  try {
    // Independent queries → run in parallel
    const [tenants, counts] = await Promise.all([
      Tenant.find().sort({ createdAt: -1 }).lean(),
      Employee.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$tenantId', count: { $sum: 1 } } },
      ]),
    ]);
    const countMap = counts.reduce((acc, c) => {
      acc[String(c._id)] = c.count;
      return acc;
    }, {});

    const result = tenants.map((t) => ({
      ...t,
      activeEmployees: countMap[String(t._id)] || 0,
    }));

    return res.json(result);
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

export default router;
