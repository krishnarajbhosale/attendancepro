import express from 'express';
import { generateAttendanceExcel } from '../services/excelService.js';
import {
  generateAttendanceReportPDF,
  generatePayrollReportPDF,
} from '../services/pdfService.js';
import DailyAttendance from '../models/DailyAttendance.js';
import Employee from '../models/Employee.js';
import Tenant from '../models/Tenant.js';
import Payroll from '../models/Payroll.js';
import { MONTH_NAMES } from '../services/pdfLayout.js';

const router = express.Router();

const parseMonthYear = (req, res) => {
  const month = parseInt(req.query.month, 10);
  const year = parseInt(req.query.year, 10);
  if (isNaN(month) || month < 1 || month > 12) {
    res.status(400).json({ error: 'A valid month (1-12) is required.' });
    return null;
  }
  if (isNaN(year) || year < 1000 || year > 9999) {
    res.status(400).json({ error: 'A valid 4-digit year is required.' });
    return null;
  }
  return { month, year };
};

// GET /api/reports/attendance/excel?month=&year=  (legacy Excel grid — kept)
router.get('/attendance/excel', async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;
    const tenantId = req.user.tenantId;

    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month - 1, daysInMonth, 23, 59, 59);

    const [employees, records, tenant] = await Promise.all([
      Employee.find({ tenantId, isActive: true }).sort({ name: 1 }).lean(),
      DailyAttendance.find({ tenantId, date: { $gte: startDate, $lte: endDate } }).lean(),
      Tenant.findById(tenantId).select('name').lean(),
    ]);

    const tenantName = tenant ? tenant.name : 'Company';
    const buffer = await generateAttendanceExcel(records, employees, month, year, tenantName);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="attendance-${month}-${year}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/attendance/pdf?month=&year=&department=&employeeId=
router.get('/attendance/pdf', async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;
    const tenantId = req.user.tenantId;
    const { department, employeeId } = req.query;

    const empFilter = { tenantId, isActive: true };
    if (department) empFilter.department = department;
    if (employeeId) empFilter._id = employeeId;

    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month - 1, daysInMonth, 23, 59, 59, 999));

    const [employees, tenant] = await Promise.all([
      Employee.find(empFilter).sort({ name: 1 }).lean(),
      Tenant.findById(tenantId).select('name').lean(),
    ]);

    const empIds = employees.map((e) => e._id);
    const records = await DailyAttendance.find({
      tenantId,
      employeeId: { $in: empIds },
      date: { $gte: startDate, $lte: endDate },
    }).lean();

    let employeeName = 'All';
    if (employeeId && employees[0]) {
      employeeName = `${employees[0].name} (${employees[0].employeeCode})`;
    }

    const buffer = await generateAttendanceReportPDF({
      employees,
      records,
      month,
      year,
      tenant,
      filters: { department: department || 'All', employeeName },
    });

    const filename = `Attendance_Report_${MONTH_NAMES[month - 1]}${year}_Siddhivinayak.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/payroll/pdf?month=&year=&department=
router.get('/payroll/pdf', async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;
    const tenantId = req.user.tenantId;
    const { department } = req.query;

    const tenant = await Tenant.findById(tenantId).select('name').lean();

    let payrolls = await Payroll.find({ tenantId, month, year })
      .populate('employeeId', 'name employeeCode department designation salaryType monthlySalary dailyRate')
      .lean();

    if (department) {
      payrolls = payrolls.filter((p) => p.employeeId?.department === department);
    }

    // Sort by employee name
    payrolls.sort((a, b) => {
      const an = a.employeeId?.name || '';
      const bn = b.employeeId?.name || '';
      return an.localeCompare(bn);
    });

    const buffer = await generatePayrollReportPDF({
      payrolls,
      month,
      year,
      tenant,
      filters: { department: department || 'All' },
    });

    const filename = `Payroll_Report_${MONTH_NAMES[month - 1]}${year}_Siddhivinayak.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send(buffer);
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/summary?month=&year=
router.get('/summary', async (req, res, next) => {
  try {
    const my = parseMonthYear(req, res);
    if (!my) return;
    const { month, year } = my;
    const tenantId = req.user.tenantId;

    const daysInMonth = new Date(year, month, 0).getDate();
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month - 1, daysInMonth, 23, 59, 59);

    const [totalEmployees, records, payrolls] = await Promise.all([
      Employee.countDocuments({ tenantId, isActive: true }),
      DailyAttendance.find({ tenantId, date: { $gte: startDate, $lte: endDate } })
        .select('status overtimeMinutes')
        .lean(),
      Payroll.find({ tenantId, month, year }).select('netSalary').lean(),
    ]);

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalHalfDays = 0;
    let totalOvertimeMinutes = 0;
    for (const r of records) {
      if (r.status === 'present') totalPresent++;
      else if (r.status === 'absent') totalAbsent++;
      else if (r.status === 'half_day') totalHalfDays++;
      totalOvertimeMinutes += r.overtimeMinutes || 0;
    }

    const totalPayroll = payrolls.reduce((sum, p) => sum + (p.netSalary || 0), 0);

    return res.json({
      totalEmployees,
      totalPresent,
      totalAbsent,
      totalHalfDays,
      totalOvertimeHours: parseFloat((totalOvertimeMinutes / 60).toFixed(2)),
      totalPayroll: parseFloat(totalPayroll.toFixed(2)),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
