/**
 * Auto-detects and parses attendance files from common biometric devices.
 * Supported formats:
 *  1. ATTLOG.DAT — ZKTeco / eSSL (fingerprint AND face machines share this format)
 *  2. CSV        — Hikvision, Dahua, generic exports
 *
 * Returns: Array of { employeeCode: string, punchTime: Date, punchType: number }
 * punchType: 0 = check-in, 1 = check-out
 */
export function parseAttendanceFile(fileContent) {
  const text = fileContent.toString().trim();
  const lines = text.split('\n').filter((l) => l.trim());

  if (!lines.length) throw new Error('File is empty.');

  // Detect format by inspecting the first data line (skip header rows)
  const firstLine = lines.find(
    (l) =>
      !l.toLowerCase().startsWith('no') &&
      !l.toLowerCase().startsWith('id') &&
      !l.toLowerCase().startsWith('emp')
  );

  if (!firstLine) throw new Error('Could not detect file format — no data rows found.');

  const isCSV = firstLine.includes(',');
  return isCSV ? parseCSV(lines) : parseAttlog(lines);
}

// Tab/space separated: employeeCode  YYYY-MM-DD  HH:MM:SS  [punchType]
function parseAttlog(lines) {
  const records = [];

  for (const line of lines) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 3) continue;

    const employeeCode = parts[0];
    const dateStr = parts[1]; // YYYY-MM-DD
    const timeStr = parts[2]; // HH:MM:SS
    const rawType = parseInt(parts[3], 10) || 0;

    const punchTime = new Date(`${dateStr}T${timeStr}`);
    if (isNaN(punchTime.getTime())) continue;

    // Device codes: 0,4 = check-in → 0; 1,5 = check-out → 1
    const punchType = [1, 5].includes(rawType) ? 1 : 0;
    records.push({ employeeCode, punchTime, punchType });
  }

  return records;
}

function parseCSV(lines) {
  const records = [];

  // Skip the header row if one exists
  const headerIdx = lines.findIndex(
    (l) => l.toLowerCase().includes('id') || l.toLowerCase().includes('emp')
  );
  const dataLines = headerIdx >= 0 ? lines.slice(headerIdx + 1) : lines;

  for (const line of dataLines) {
    const parts = line.split(',').map((p) => p.trim().replace(/"/g, ''));
    if (parts.length < 3) continue;

    // Common CSV column orders:
    //  Format A: EmployeeCode, Date, Time, PunchType
    //  Format B: EmployeeCode, DateTime, PunchType
    let employeeCode;
    let punchTime;
    let punchType;

    const maybeDateTime = parts[1];
    if (maybeDateTime.includes(' ') || maybeDateTime.includes('T')) {
      // Format B: combined datetime
      employeeCode = parts[0];
      punchTime = new Date(maybeDateTime);
      punchType = parseInt(parts[2], 10) || 0;
    } else {
      // Format A: separate date and time columns
      employeeCode = parts[0];
      punchTime = new Date(`${parts[1]}T${parts[2]}`);
      punchType = parseInt(parts[3], 10) || 0;
    }

    if (!employeeCode || isNaN(punchTime?.getTime())) continue;
    punchType = [1, 5].includes(punchType) ? 1 : 0;
    records.push({ employeeCode, punchTime, punchType });
  }

  return records;
}
