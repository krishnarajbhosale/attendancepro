import AttendanceLog from '../models/AttendanceLog.js';
import DailyAttendance from '../models/DailyAttendance.js';
import Employee from '../models/Employee.js';
import Shift from '../models/Shift.js';

/**
 * Fills in missing DailyAttendance records for every active employee for a month,
 * so payroll can count absences DIRECTLY from records instead of deriving them.
 *  - Working day with no record  → status 'absent'
 *  - Weekly off with no record   → status 'weekly_off' (zero salary impact)
 * Days before the employee's join date and future days are never auto-filled.
 * MUST be called before generating payroll. Returns number of records created.
 */
export async function finalizeMonthAttendance(tenantId, month, year) {
  const employees = await Employee.find({ tenantId, isActive: true })
    .select('employeeCode name shiftId joinDate')
    .populate('shiftId')
    .lean();

  const daysInMonth = new Date(year, month, 0).getDate();

  // Never auto-mark today or future days absent (month may still be in progress)
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());

  let filled = 0;

  for (const employee of employees) {
    const shift = employee.shiftId;
    if (!shift) continue;

    const monthStart = new Date(Date.UTC(year, month - 1, 1));
    const monthEnd = new Date(Date.UTC(year, month - 1, daysInMonth, 23, 59, 59, 999));

    // One query per employee: which days already have a record?
    const existing = await DailyAttendance.find({
      tenantId,
      employeeId: employee._id,
      date: { $gte: monthStart, $lte: monthEnd },
    }).select('date').lean();
    const existingDays = new Set(existing.map((r) => new Date(r.date).getUTCDate()));

    const joinDate = employee.joinDate ? new Date(employee.joinDate) : null;
    const joinUtc = joinDate
      ? Date.UTC(joinDate.getFullYear(), joinDate.getMonth(), joinDate.getDate())
      : null;

    const missing = [];
    for (let d = 1; d <= daysInMonth; d++) {
      if (existingDays.has(d)) continue;

      // Records are stored at UTC midnight of the calendar day
      const date = new Date(Date.UTC(year, month - 1, d));
      if (date.getTime() >= todayUtc) continue;                 // don't fill future days
      if (joinUtc !== null && date.getTime() < joinUtc) continue; // don't fill pre-join days

      const dayOfWeek = new Date(year, month - 1, d).getDay();
      const status = shift.weeklyOffs.includes(dayOfWeek) ? 'weekly_off' : 'absent';

      missing.push({
        tenantId,
        employeeId: employee._id,
        date,
        status,
        checkIn: null,
        checkOut: null,
        workedMinutes: 0,
        overtimeMinutes: 0,
        isLate: false,
        lateByMinutes: 0,
        isEarlyExit: false,
        earlyExitByMinutes: 0,
        remarks: status === 'absent' ? 'Auto-marked absent (no punch data)' : '',
      });
    }

    if (missing.length > 0) {
      try {
        await DailyAttendance.insertMany(missing, { ordered: false });
        filled += missing.length;
      } catch (err) {
        // 11000 = a record appeared concurrently; everything else is a real error
        if (err.code !== 11000) throw err;
        filled += missing.length - (err.writeErrors?.length || 0);
      }
    }
  }

  return filled;
}

/**
 * Given a date string (YYYY-MM-DD), process attendance for ALL employees
 * of a tenant and upsert DailyAttendance records.
 */
export async function processAttendanceForDate(tenantId, dateStr) {
  // Build start/end of day
  const dayStart = new Date(`${dateStr}T00:00:00.000Z`);
  const dayEnd   = new Date(`${dateStr}T23:59:59.999Z`);

  // Get all active employees with their shifts (read-only → lean)
  const employees = await Employee.find({ tenantId, isActive: true })
    .select('employeeCode name shiftId')
    .populate('shiftId')
    .lean();

  const results = { processed: 0, skipped: 0 };

  for (const employee of employees) {
    const shift = employee.shiftId;
    if (!shift) { results.skipped++; continue; }

    // Check if this day is a weekly off
    const dayOfWeek = new Date(dateStr).getDay(); // 0=Sun, 6=Sat
    if (shift.weeklyOffs.includes(dayOfWeek)) {
      await DailyAttendance.findOneAndUpdate(
        { tenantId, employeeId: employee._id, date: dayStart },
        { tenantId, employeeId: employee._id, date: dayStart,
          status: 'weekly_off', workedMinutes: 0, overtimeMinutes: 0,
          checkIn: null, checkOut: null, isLate: false, lateByMinutes: 0,
          isEarlyExit: false, earlyExitByMinutes: 0 },
        { upsert: true, new: true }
      );
      results.processed++;
      continue;
    }

    // Get all punches for this employee on this day
    const punches = await AttendanceLog.find({
      tenantId,
      employeeCode: employee.employeeCode,
      punchTime: { $gte: dayStart, $lte: dayEnd }
    }).sort({ punchTime: 1 }).lean();

    // --- ABSENT ---
    if (punches.length === 0) {
      await DailyAttendance.findOneAndUpdate(
        { tenantId, employeeId: employee._id, date: dayStart },
        { tenantId, employeeId: employee._id, date: dayStart,
          status: 'absent', workedMinutes: 0, overtimeMinutes: 0,
          checkIn: null, checkOut: null, isLate: false, lateByMinutes: 0,
          isEarlyExit: false, earlyExitByMinutes: 0 },
        { upsert: true, new: true }
      );
      results.processed++;
      continue;
    }

    // First punch = check-in, Last punch = check-out
    const checkIn  = punches[0].punchTime;
    const checkOut = punches[punches.length - 1].punchTime;
    const workedMinutes = punches.length > 1
      ? Math.floor((checkOut - checkIn) / 60000)
      : 0;

    // Parse shift times as Date objects on the same day
    const [startH, startM] = shift.startTime.split(':').map(Number);
    const [endH,   endM]   = shift.endTime.split(':').map(Number);

    const shiftStart = new Date(dateStr);
    shiftStart.setHours(startH, startM, 0, 0);
    const shiftEnd = new Date(dateStr);
    shiftEnd.setHours(endH, endM, 0, 0);
    const shiftDurationMins = (shiftEnd - shiftStart) / 60000;

    // Late check
    const graceCutoff = new Date(shiftStart.getTime() + shift.gracePeriodMins * 60000);
    const isLate = checkIn > graceCutoff;
    const lateByMinutes = isLate
      ? Math.floor((checkIn - shiftStart) / 60000)
      : 0;

    // Early exit check
    const isEarlyExit = punches.length > 1 && checkOut < shiftEnd;
    const earlyExitByMinutes = isEarlyExit
      ? Math.floor((shiftEnd - checkOut) / 60000)
      : 0;

    // Overtime: only count if worked more than shift + buffer
    const overtimeMinutes =
      workedMinutes > shiftDurationMins + shift.overtimeAfterMins
        ? Math.floor(workedMinutes - shiftDurationMins)
        : 0;

    // Status: half_day if worked less than halfDayMinutes
    let status = 'present';
    if (workedMinutes < shift.halfDayMinutes) status = 'half_day';

    await DailyAttendance.findOneAndUpdate(
      { tenantId, employeeId: employee._id, date: dayStart },
      {
        tenantId, employeeId: employee._id, date: dayStart,
        checkIn, checkOut: punches.length > 1 ? checkOut : null,
        workedMinutes, overtimeMinutes, status,
        isLate, lateByMinutes, isEarlyExit, earlyExitByMinutes
      },
      { upsert: true, new: true }
    );
    results.processed++;
  }

  return results;
}
