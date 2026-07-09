import mongoose from 'mongoose';
const { Schema } = mongoose;

const tenantSchema = new Schema({
  name:     { type: String, required: true, trim: true },
  slug:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  isActive: { type: Boolean, default: true },
  plan:     { type: String, enum: ['basic', 'pro'], default: 'basic' },
}, { timestamps: true });

export default mongoose.model('Tenant', tenantSchema);
