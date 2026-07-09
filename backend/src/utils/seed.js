import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    const existing = await User.findOne({ role: 'super_admin' });
    if (existing) {
      console.log('Super admin already exists:', existing.email);
      process.exit(0);
    }

    const hash = await bcrypt.hash(process.env.SUPER_ADMIN_PASSWORD, 12);
    await User.create({
      name: 'Super Admin',
      email: process.env.SUPER_ADMIN_EMAIL,
      passwordHash: hash,
      role: 'super_admin',
      tenantId: null
    });

    console.log('✅ Super admin created successfully');
    console.log('   Email:', process.env.SUPER_ADMIN_EMAIL);
    console.log('   Password:', process.env.SUPER_ADMIN_PASSWORD);
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
};

seed();
