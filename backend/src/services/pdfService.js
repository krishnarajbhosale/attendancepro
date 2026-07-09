import {
  BRAND, COMPANY, MARGIN, MONTH_NAMES,
  createPdfDoc, bufferFromDoc, drawHeader, drawTitleBlock,
  drawTable, finalizePages, formatINR,
} from './pdfLayout.js';

/**
 * Individual employee payslip — professional branded PDF.
 */
export function generatePayslipPDF(payroll, employee, tenant) {
  const doc = createPdfDoc();
  const done = bufferFromDoc(doc);

  const monthYear = `${MONTH_NAMES[payroll.month - 1]} ${payroll.year}`;
  const companyName = tenant?.name || COMPANY.name;

  let y = drawHeader(doc, { companyName });
  y = drawTitleBlock(doc, y, {
    title: 'SALARY SLIP',
    period: monthYear,
    generatedOn: new Date().toLocaleDateString('en-IN'),
    filters: [
      ['Employee', `${employee.name} (${employee.employeeCode})`],
      ['Status', payroll.status === 'finalized' ? 'Finalized' : 'Draft'],
    ],
  });

  // Employee meta
  doc.fillColor(BRAND.navy).font('Helvetica-Bold').fontSize(9).text('Employee Details', MARGIN, y);
  y = doc.y + 4;
  doc.fillColor(BRAND.text).font('Helvetica').fontSize(9);
  doc.text(`Name: ${employee.name}`, MARGIN, y);
  doc.text(`Code: ${employee.employeeCode}`, MARGIN + 220, y);
  y += 12;
  doc.text(`Designation: ${employee.designation || '—'}`, MARGIN, y);
  doc.text(`Department: ${employee.department || '—'}`, MARGIN + 220, y);
  y += 18;

  // Attendance summary table
  const attCols = [
    { key: 'l', label: 'Metric', width: 200, align: 'left' },
    { key: 'v', label: 'Value', width: 140, align: 'right' },
  ];
  const attRows = [
    { l: 'Working Days', v: payroll.workingDays },
    { l: 'Present Days', v: payroll.presentDays },
    { l: 'Absent Days', v: payroll.absentDays },
    { l: 'Half Days', v: payroll.halfDays },
    { l: 'Late Days', v: payroll.lateDays },
    { l: 'Overtime', v: `${Math.floor((payroll.overtimeMinutes || 0) / 60)}h ${(payroll.overtimeMinutes || 0) % 60}m` },
  ];
  y = drawTable(doc, y, attCols, attRows);

  // Salary breakdown
  doc.fillColor(BRAND.navy).font('Helvetica-Bold').fontSize(9).text('Salary Breakdown', MARGIN, y);
  y = doc.y + 6;

  const salCols = [
    { key: 'l', label: 'Particulars', width: 260, align: 'left' },
    { key: 'v', label: 'Amount (₹)', width: 140, align: 'right' },
  ];
  const salRows = [
    { l: 'Gross Salary', v: formatINR(payroll.grossSalary) },
    { l: 'Absent Deduction', v: `-${formatINR(payroll.deductions?.absentDeduction)}` },
    { l: 'Half Day Deduction', v: `-${formatINR(payroll.deductions?.halfDayDeduction)}` },
    { l: 'Overtime Pay', v: `+${formatINR(payroll.overtimePay)}` },
  ];
  y = drawTable(doc, y, salCols, salRows, {
    showTotals: true,
    totalsRow: { l: 'Net Payable', v: formatINR(payroll.netSalary) },
  });

  if (payroll.status === 'finalized' && payroll.finalizedAt) {
    doc
      .fillColor(BRAND.navy)
      .font('Helvetica')
      .fontSize(8)
      .text(`Finalized on ${new Date(payroll.finalizedAt).toLocaleDateString('en-IN')}`, MARGIN, y);
  }

  // Signature lines
  y = Math.max(y + 40, doc.page.height - MARGIN - 80);
  doc.strokeColor(BRAND.border).lineWidth(0.75);
  doc.moveTo(MARGIN, y).lineTo(MARGIN + 150, y).stroke();
  doc.moveTo(doc.page.width - MARGIN - 150, y).lineTo(doc.page.width - MARGIN, y).stroke();
  doc.fillColor(BRAND.muted).font('Helvetica').fontSize(8);
  doc.text('Employee Signature', MARGIN, y + 4, { width: 150, align: 'center' });
  doc.text('Authorised Signatory', doc.page.width - MARGIN - 150, y + 4, { width: 150, align: 'center' });

  finalizePages(doc);
  doc.end();
  return done;
}

/**
 * Monthly attendance report PDF — NO salary figures.
 */
export function generateAttendanceReportPDF({
  employees, records, month, year, tenant, filters = {},
}) {
  const doc = createPdfDoc();
  const done = bufferFromDoc(doc);

  const monthYear = `${MONTH_NAMES[month - 1]} ${year}`;
  const companyName = tenant?.name || COMPANY.name;

  // Aggregate per employee
  const byEmp = new Map();
  for (const emp of employees) {
    byEmp.set(String(emp._id), {
      code: emp.employeeCode,
      name: emp.name,
      designation: emp.designation || '—',
      department: emp.department || '—',
      workingDays: 0,
      present: 0,
      absent: 0,
      half: 0,
      leave: 0,
      weekOff: 0,
      otMinutes: 0,
    });
  }

  for (const r of records) {
    const key = String(r.employeeId?._id || r.employeeId);
    const row = byEmp.get(key);
    if (!row) continue;
    if (r.status === 'present') { row.present++; row.workingDays++; }
    else if (r.status === 'absent') { row.absent++; row.workingDays++; }
    else if (r.status === 'half_day') { row.half++; row.workingDays++; }
    else if (r.status === 'leave') { row.leave++; }
    else if (r.status === 'weekly_off') { row.weekOff++; }
    else if (r.status === 'holiday') { /* no count */ }
    row.otMinutes += r.overtimeMinutes || 0;
  }

  // If workingDays still 0, derive from present+absent+half (already counted)
  // Attendance % = (present + half*0.5) / (present+absent+half) * 100
  const rows = [...byEmp.values()].map((r) => {
    const denom = r.present + r.absent + r.half;
    const pct = denom > 0
      ? (((r.present + r.half * 0.5) / denom) * 100).toFixed(1) + '%'
      : '—';
    const otHrs = (r.otMinutes / 60).toFixed(1);
    return [
      r.code,
      r.name,
      r.designation,
      r.department,
      String(r.present + r.absent + r.half),
      String(r.present),
      String(r.absent),
      String(r.half),
      String(r.leave),
      String(r.weekOff),
      otHrs,
      pct,
    ];
  });

  let y = drawHeader(doc, { companyName });
  y = drawTitleBlock(doc, y, {
    title: 'MONTHLY ATTENDANCE REPORT',
    period: monthYear,
    generatedOn: new Date().toLocaleDateString('en-IN'),
    filters: [
      ['Department', filters.department || 'All'],
      ['Employee', filters.employeeName || 'All'],
    ],
  });

  // Usable width ≈ 565pt with 15mm margins on A4
  const cols = [
    { key: 0, label: 'ID', width: 36, align: 'left' },
    { key: 1, label: 'Name', width: 90, align: 'left' },
    { key: 2, label: 'Designation', width: 70, align: 'left' },
    { key: 3, label: 'Dept/Site', width: 60, align: 'left' },
    { key: 4, label: 'WD', width: 28, align: 'right' },
    { key: 5, label: 'P', width: 24, align: 'right' },
    { key: 6, label: 'A', width: 24, align: 'right' },
    { key: 7, label: 'H', width: 24, align: 'right' },
    { key: 8, label: 'L', width: 24, align: 'right' },
    { key: 9, label: 'WO', width: 28, align: 'right' },
    { key: 10, label: 'OT(h)', width: 36, align: 'right' },
    { key: 11, label: 'Att%', width: 36, align: 'right' },
  ];

  const totals = [
    '', 'TOTAL', '', '',
    String(rows.reduce((s, r) => s + Number(r[4] || 0), 0)),
    String(rows.reduce((s, r) => s + Number(r[5] || 0), 0)),
    String(rows.reduce((s, r) => s + Number(r[6] || 0), 0)),
    String(rows.reduce((s, r) => s + Number(r[7] || 0), 0)),
    String(rows.reduce((s, r) => s + Number(r[8] || 0), 0)),
    String(rows.reduce((s, r) => s + Number(r[9] || 0), 0)),
    '',
    '',
  ];

  drawTable(doc, y, cols, rows, { showTotals: true, totalsRow: totals });
  finalizePages(doc);
  doc.end();
  return done;
}

/**
 * Monthly payroll / salary register PDF.
 * Attendance used only for payable-days display; amounts from Payroll records.
 */
export function generatePayrollReportPDF({
  payrolls, month, year, tenant, filters = {},
}) {
  const doc = createPdfDoc();
  const done = bufferFromDoc(doc);

  const monthYear = `${MONTH_NAMES[month - 1]} ${year}`;
  const companyName = tenant?.name || COMPANY.name;

  let y = drawHeader(doc, { companyName });
  y = drawTitleBlock(doc, y, {
    title: 'MONTHLY PAYROLL REPORT',
    period: monthYear,
    generatedOn: new Date().toLocaleDateString('en-IN'),
    filters: [
      ['Department', filters.department || 'All'],
      ['Records', String(payrolls.length)],
    ],
  });

  // Landscape-ish dense columns on portrait — keep essential fields
  const cols = [
    { key: 0, label: 'ID', width: 32, align: 'left' },
    { key: 1, label: 'Name', width: 78, align: 'left' },
    { key: 2, label: 'Desig.', width: 55, align: 'left' },
    { key: 3, label: 'Dept', width: 48, align: 'left' },
    { key: 4, label: 'P.Days', width: 40, align: 'right' },
    { key: 5, label: 'Basic', width: 52, align: 'right' },
    { key: 6, label: 'Gross', width: 50, align: 'right' },
    { key: 7, label: 'OT Amt', width: 42, align: 'right' },
    { key: 8, label: 'Deduct.', width: 50, align: 'right' },
    { key: 9, label: 'Net Pay', width: 55, align: 'right' },
    { key: 10, label: 'Sign', width: 30, align: 'center' },
  ];

  const rows = payrolls.map((p) => {
    const emp = p.employeeId || {};
    // Payable days from existing business logic: present + half*0.5
    // (week offs / leave are not paid days in current salary engine)
    const payableDays = (p.presentDays || 0) + (p.halfDays || 0) * 0.5;
    const basic = emp.salaryType === 'daily'
      ? (emp.dailyRate || 0)
      : (emp.monthlySalary || p.grossSalary || 0);
    const deductions =
      (p.deductions?.absentDeduction || 0) + (p.deductions?.halfDayDeduction || 0);

    return [
      emp.employeeCode || '—',
      emp.name || '—',
      emp.designation || '—',
      emp.department || '—',
      payableDays.toFixed(1),
      formatINR(basic),
      formatINR(p.grossSalary),
      formatINR(p.overtimePay),
      formatINR(deductions),
      formatINR(p.netSalary),
      '',
    ];
  });

  const sum = (idx) => rows.reduce((s, r) => {
    const n = Number(String(r[idx]).replace(/[₹,]/g, ''));
    return s + (isNaN(n) ? 0 : n);
  }, 0);

  const totals = [
    '', 'GRAND TOTAL', '', '',
    '',
    '',
    formatINR(sum(6)),
    formatINR(sum(7)),
    formatINR(sum(8)),
    formatINR(sum(9)),
    '',
  ];

  drawTable(doc, y, cols, rows, { showTotals: true, totalsRow: totals });

  // Note about placeholders
  const noteY = doc.y + 8;
  doc
    .fillColor(BRAND.muted)
    .font('Helvetica')
    .fontSize(7)
    .text(
      'Note: Allowances / Advance / PF / ESIC columns are not configured in this system. Deductions shown are attendance-based (absent + half-day) only.',
      MARGIN,
      noteY,
      { width: doc.page.width - MARGIN * 2 }
    );

  finalizePages(doc);
  doc.end();
  return done;
}
