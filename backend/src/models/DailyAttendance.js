import mongoose from 'mongoose';
const { Schema } = mongoose;

const dailyAttendanceSchema = new Schema({
  tenantId:           { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  employeeId:         { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  date:               { type: Date, required: true },  // midnight UTC of the day
  checkIn:            { type: Date, default: null },
  checkOut:           { type: Date, default: null },
  workedMinutes:      { type: Number, default: 0 },
  overtimeMinutes:    { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['present', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off'],
    required: true
  },
  isLate:             { type: Boolean, default: false },
  lateByMinutes:      { type: Number, default: 0 },
  isEarlyExit:        { type: Boolean, default: false },
  earlyExitByMinutes: { type: Number, default: 0 },
  remarks:            { type: String, default: '' },
  isManual:           { type: Boolean, default: false },
}, { timestamps: true });

// One record per employee per day per tenant.
// This index also serves the monthly payroll range query (same key prefix).
dailyAttendanceSchema.index(
  { tenantId: 1, employeeId: 1, date: 1 },
  { unique: true }
);

// Fast dashboard count queries (today's present/absent/half-day counts)
dailyAttendanceSchema.index({ tenantId: 1, date: 1, status: 1 });

export default mongoose.model('DailyAttendance', dailyAttendanceSchema);
