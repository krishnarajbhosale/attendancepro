import mongoose from 'mongoose';
const { Schema } = mongoose;

const shiftSchema = new Schema({
  tenantId:          { type: Schema.Types.ObjectId, ref: 'Tenant', required: true, index: true },
  name:              { type: String, required: true, trim: true },  // e.g. "Morning Shift"
  startTime:         { type: String, required: true },              // "09:00" (24hr)
  endTime:           { type: String, required: true },              // "18:00" (24hr)
  gracePeriodMins:   { type: Number, default: 10 },  // late marked after this many mins
  halfDayMinutes:    { type: Number, default: 240 }, // less than 4 hrs = half day
  overtimeAfterMins: { type: Number, default: 30 },  // OT counted after extra 30 mins
  weeklyOffs:        { type: [Number], default: [0] }, // 0=Sun, 1=Mon ... 6=Sat
}, { timestamps: true });

export default mongoose.model('Shift', shiftSchema);
