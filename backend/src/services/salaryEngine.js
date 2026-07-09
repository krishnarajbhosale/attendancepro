import Employee from '../models/Employee.js';
import DailyAttendance from '../models/DailyAttendance.js';
import Payroll from '../models/Payroll.js';

/**
 * Generates (or regenerates) one employee's payroll for a month.
 *
 * PRECONDITION: finalizeMonthAttendance(tenantId, month, year) must run first
 * (done at batch level in POST /api/payroll/generate) so every day has a record.
 *
 * Salary rules:
 *  - Weekly offs / holidays / leave → ZERO salary impact, never deducted.
 *  - absentDays is counted DIRECTLY from 'absent' records, never derived from
 *    (workingDays - present - halfDays) — deriving breaks when records are missing.
 *  - Monthly: per-day rate = monthlySalary ÷ WORKING days (never calendar days).
 *  - Daily: paid only for days actually worked; no separate deductions.
 */
export async function generatePayrollForEmployee(tenantId, employeeId, month, year) {
  const employee = await Employee.findOne({ _id: employeeId, tenantId })
    .populate('shiftId')
    .lean();
  if (!employee) throw new Error('Employee not found');

  const shift = employee.shiftId;
  if (!shift) throw new Error(`Shift not assigned to employee: ${employee.name}`);

  // Never overwrite a finalized (locked) payroll
  const existing = await Payroll.findOne({ tenantId, employeeId, month, year })
    .select('status')
    .lean();
  if (existing?.status === 'finalized') {
    throw new Error(`Payroll already finalized for ${employee.name}`);
  }

  // ── STEP 1: Count working days in the month (exclude weekly offs) ──
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (!shift.weeklyOffs.includes(dow)) workingDays++;
  }

  // ── STEP 2: Fetch all attendance records for this employee this month ──
  // DailyAttendance dates are stored at UTC midnight of the calendar day
  const startDate = new Date(Date.UTC(year, month - 1, 1));
  const endDate = new Date(Date.UTC(year, month - 1, daysInMonth, 23, 59, 59, 999));

  const records = await DailyAttendance.find({
    tenantId,
    employeeId,
    date: { $gte: startDate, $lte: endDate },
  }).select('status isLate overtimeMinutes').lean();

  // ── STEP 3: Count each status DIRECTLY from records ──
  // 'weekly_off', 'holiday' and 'leave' records carry zero deduction by design
  const presentDays = records.filter((r) => r.status === 'present').length;
  const halfDays = records.filter((r) => r.status === 'half_day').length;
  const absentDays = records.filter((r) => r.status === 'absent').length;
  const lateDays = records.filter((r) => r.isLate === true).length;
  const overtimeMinutes = records.reduce((sum, r) => sum + (r.overtimeMinutes || 0), 0);

  // ── STEP 4: Gross salary + per-day rate ──
  let grossSalary = 0;
  let perDayRate = 0;

  if (employee.salaryType === 'monthly') {
    // Monthly: full salary guaranteed, deductions only for absences
    grossSalary = employee.monthlySalary;
    perDayRate = workingDays > 0 ? grossSalary / workingDays : 0;
  } else {
    // Daily wage: paid only for days actually worked
    perDayRate = employee.dailyRate;
    grossSalary = presentDays * perDayRate + halfDays * perDayRate * 0.5;
  }

  // ── STEP 5: Deductions (monthly only — daily gross already reflects absences) ──
  const absentDeduction = employee.salaryType === 'monthly'
    ? parseFloat((absentDays * perDayRate).toFixed(2))
    : 0;
  const halfDayDeduction = employee.salaryType === 'monthly'
    ? parseFloat((halfDays * perDayRate * 0.5).toFixed(2))
    : 0;

  // ── STEP 6: Overtime pay ──
  const overtimePay = employee.overtimeRatePerHour > 0 && overtimeMinutes > 0
    ? parseFloat(((overtimeMinutes / 60) * employee.overtimeRatePerHour).toFixed(2))
    : 0;

  // ── STEP 7: Net salary (never negative) ──
  const netSalary = Math.max(
    0,
    parseFloat((grossSalary - absentDeduction - halfDayDeduction + overtimePay).toFixed(2))
  );

  // ── STEP 8: Save / update ──
  const payroll = await Payroll.findOneAndUpdate(
    { tenantId, employeeId, month, year },
    {
      tenantId, employeeId, month, year,
      workingDays, presentDays, absentDays, halfDays, lateDays,
      overtimeMinutes,
      grossSalary: parseFloat(grossSalary.toFixed(2)),
      deductions: { absentDeduction, halfDayDeduction },
      overtimePay,
      netSalary,
      status: 'draft',
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return payroll;
}
