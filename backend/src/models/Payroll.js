import mongoose from 'mongoose';
const { Schema } = mongoose;

const payrollSchema = new Schema({
  tenantId:    { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  employeeId:  { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  month:       { type: Number, required: true, min: 1, max: 12 },
  year:        { type: Number, required: true },
  workingDays: { type: Number, default: 0 },
  presentDays: { type: Number, default: 0 },
  absentDays:  { type: Number, default: 0 },
  halfDays:    { type: Number, default: 0 },
  lateDays:    { type: Number, default: 0 },
  overtimeMinutes: { type: Number, default: 0 },
  grossSalary: { type: Number, default: 0 },
  deductions: {
    absentDeduction:  { type: Number, default: 0 },
    halfDayDeduction: { type: Number, default: 0 },
  },
  overtimePay: { type: Number, default: 0 },
  netSalary:   { type: Number, default: 0 },
  status:      { type: String, enum: ['draft', 'finalized'], default: 'draft' },
  finalizedAt: { type: Date, default: null },
}, { timestamps: true });

// One payroll record per employee per month per year
payrollSchema.index(
  { tenantId: 1, employeeId: 1, month: 1, year: 1 },
  { unique: true }
);

// Fast monthly payroll list (tenant + month + year without employeeId)
payrollSchema.index({ tenantId: 1, month: 1, year: 1 });

export default mongoose.model('Payroll', payrollSchema);
