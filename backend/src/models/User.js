import mongoose from 'mongoose';
const { Schema } = mongoose;

const userSchema = new Schema({
  tenantId:         { type: Schema.Types.ObjectId, ref: 'Tenant', default: null },
  name:             { type: String, required: true, trim: true },
  email:            { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash:     { type: String, required: true, select: false },
  role:             { type: String, enum: ['super_admin', 'admin'], required: true },
  isActive:         { type: Boolean, default: true },
  refreshTokenHash: { type: String, select: false, default: null },
  lastLogin:        { type: Date },
}, { timestamps: true });

export default mongoose.model('User', userSchema);
