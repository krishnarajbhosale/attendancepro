import mongoose from 'mongoose';
const { Schema } = mongoose;

const attendanceLogSchema = new Schema({
  tenantId:     { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  employeeCode: { type: String, required: true, trim: true },
  punchTime:    { type: Date, required: true },
  punchType:    { type: Number, default: 0 },  // 0=check-in, 1=check-out
  source:       { type: String, enum: ['device', 'manual'], default: 'device' },
}, { timestamps: true });

// Prevent duplicate punches if same file is imported twice.
// Also serves the per-day punch lookup during processing (same key prefix).
attendanceLogSchema.index(
  { tenantId: 1, employeeCode: 1, punchTime: 1 },
  { unique: true }
);

export default mongoose.model('AttendanceLog', attendanceLogSchema);
