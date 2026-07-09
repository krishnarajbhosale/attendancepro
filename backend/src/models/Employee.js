import mongoose from 'mongoose';
const { Schema } = mongoose;

const employeeSchema = new Schema({
  tenantId:            { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  employeeCode:        { type: String, required: true, trim: true },
  // employeeCode = the User ID enrolled on the biometric device (e.g. "001", "002")
  name:                { type: String, required: true, trim: true },
  phone:               { type: String, trim: true, default: '' },
  department:          { type: String, trim: true, default: '' },
  designation:         { type: String, trim: true, default: '' },
  shiftId:             { type: Schema.Types.ObjectId, ref: 'Shift', required: true },
  salaryType:          { type: String, enum: ['monthly', 'daily'], required: true },
  monthlySalary:       { type: Number, default: 0 },
  dailyRate:           { type: Number, default: 0 },
  overtimeRatePerHour: { type: Number, default: 0 },
  joinDate:            { type: Date, required: true },
  isActive:            { type: Boolean, default: true },
}, { timestamps: true });

// One employee code per tenant (device user ID must be unique within a company)
employeeSchema.index({ tenantId: 1, employeeCode: 1 }, { unique: true });

// Fast name-sorted lists and active-employee filters
employeeSchema.index({ tenantId: 1, name: 1 });
employeeSchema.index({ tenantId: 1, isActive: 1 });

export default mongoose.model('Employee', employeeSchema);
