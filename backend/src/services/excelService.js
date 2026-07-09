import ExcelJS from 'exceljs';

export async function generateAttendanceExcel(records, employees, month, year, tenantName) {
  const workbook  = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Attendance');
  const daysInMonth = new Date(year, month, 0).getDate();
  const monthNames  = ['Jan','Feb','Mar','Apr','May','Jun',
                       'Jul','Aug','Sep','Oct','Nov','Dec'];

  // Title row
  worksheet.mergeCells(1, 1, 1, daysInMonth + 5);
  const titleCell = worksheet.getCell('A1');
  titleCell.value = `${tenantName} — Attendance Sheet (${monthNames[month-1]} ${year})`;
  titleCell.font  = { bold: true, size: 14 };
  titleCell.alignment = { horizontal: 'center' };

  // Header row
  const headers = ['Code', 'Name', 'Department',
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    'Present', 'Absent', 'Half Days'
  ];
  const headerRow = worksheet.addRow(headers);
  headerRow.font = { bold: true };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };

  // Status code → color
  const statusColor = {
    present:    'FF22C55E',
    absent:     'FFEF4444',
    half_day:   'FFF59E0B',
    weekly_off: 'FFE5E7EB',
    leave:      'FF818CF8',
    holiday:    'FF6EE7B7',
  };
  const statusLabel = {
    present: 'P', absent: 'A', half_day: 'H',
    weekly_off: 'WO', leave: 'L', holiday: 'HO'
  };

  // Build lookup: employeeId_date → record
  const lookup = {};
  for (const r of records) {
    const key = `${r.employeeId.toString()}_${new Date(r.date).getDate()}`;
    lookup[key] = r;
  }

  // Data rows
  for (const emp of employees) {
    let presentDays = 0, absentDays = 0, halfDays = 0;
    const rowData = [emp.employeeCode, emp.name, emp.department || ''];

    for (let d = 1; d <= daysInMonth; d++) {
      const key    = `${emp._id.toString()}_${d}`;
      const record = lookup[key];
      const label  = record ? (statusLabel[record.status] || '?') : '-';
      rowData.push(label);
      if (record?.status === 'present')    presentDays++;
      if (record?.status === 'absent')     absentDays++;
      if (record?.status === 'half_day')   halfDays++;
    }
    rowData.push(presentDays, absentDays, halfDays);
    const dataRow = worksheet.addRow(rowData);

    // Color the day cells
    for (let d = 1; d <= daysInMonth; d++) {
      const key    = `${emp._id.toString()}_${d}`;
      const record = lookup[key];
      if (record) {
        const cell  = dataRow.getCell(d + 3);
        cell.fill   = { type: 'pattern', pattern: 'solid',
                        fgColor: { argb: statusColor[record.status] || 'FFFFFFFF' } };
        cell.alignment = { horizontal: 'center' };
      }
    }
  }

  // Auto-width for first 3 columns
  worksheet.getColumn(1).width = 10;
  worksheet.getColumn(2).width = 22;
  worksheet.getColumn(3).width = 16;

  return workbook.xlsx.writeBuffer();
}
