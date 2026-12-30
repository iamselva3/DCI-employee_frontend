import ExcelJS from 'exceljs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatReportDateHeader(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  return `${String(d).padStart(2, '0')}-${MONTHS[m - 1]}-${y}`;
}

export function formatClockTime(dateVal) {
  if (!dateVal) return '';
  const dt = new Date(dateVal);
  let hours = dt.getHours();
  const minutes = String(dt.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${hours}.${minutes} ${ampm}`;
}

export function getDatesInRange(startDate, endDate) {
  const dates = [];
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cur = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);
  while (cur <= end && dates.length < 62) {
    dates.push(toLocalIsoDate(cur));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export function buildReportMatrix({ employees, attendance, permissions, dates }) {
  const attMap = new Map();
  for (const rec of attendance) {
    attMap.set(`${rec.userId}_${rec.date}`, rec);
  }

  const permMap = new Map();
  for (const p of permissions) {
    if (p.status !== 'approved') continue;
    permMap.set(`${p.userId}_${p.date}`, p);
  }

  return employees.map((emp, idx) => {
    const cells = dates.map((date) => {
      const att = attMap.get(`${emp.id}_${date}`);
      const perm = permMap.get(`${emp.id}_${date}`);

      if (perm && perm.type === 'Leave' && !att) {
        return { isLeave: true, login: '', logout: '', permission: '', totalHrs: '' };
      }

      const login = att?.clockIn ? formatClockTime(att.clockIn) : '';
      const logout = att?.clockOut ? formatClockTime(att.clockOut) : '';
      const totalHrs = att?.totalMinutes ? (att.totalMinutes / 60).toFixed(2) : '';
      const permission =
        perm && perm.type !== 'Leave' ? perm.hours || perm.type : '';

      return { isLeave: false, login, logout, permission, totalHrs };
    });

    return {
      sno: idx + 1,
      id: emp.id,
      name: emp.name,
      cells,
    };
  });
}

export async function exportAttendanceExcel({ employees, attendance, permissions, dates, label }) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Login Report');

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } },
  };

  const row1 = sheet.getRow(1);
  row1.getCell(1).value = 'S.No';
  row1.getCell(2).value = 'Name';

  const row2 = sheet.getRow(2);
  row2.getCell(1).value = '';
  row2.getCell(2).value = '';

  sheet.mergeCells(1, 1, 2, 1);
  sheet.mergeCells(1, 2, 2, 2);

  dates.forEach((d, idx) => {
    const startCol = 3 + idx * 4;
    sheet.mergeCells(1, startCol, 1, startCol + 3);
    row1.getCell(startCol).value = formatReportDateHeader(d);

    row2.getCell(startCol).value = 'Login Time';
    row2.getCell(startCol + 1).value = 'Logout Time';
    row2.getCell(startCol + 2).value = 'Permission hrs if';
    row2.getCell(startCol + 3).value = 'Total Hrs';
  });

  [1, 2].forEach((rIdx) => {
    const r = sheet.getRow(rIdx);
    r.height = 22;
    r.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { bold: true, size: 10 };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = thinBorder;
    });
  });

  const matrix = buildReportMatrix({ employees, attendance, permissions, dates });
  matrix.forEach((empRow, rIdx) => {
    const excelRow = sheet.getRow(3 + rIdx);
    excelRow.height = 20;

    const c1 = excelRow.getCell(1);
    c1.value = empRow.sno;
    c1.alignment = { horizontal: 'center', vertical: 'middle' };
    c1.font = { bold: true, size: 10 };
    c1.border = thinBorder;

    const c2 = excelRow.getCell(2);
    c2.value = empRow.name;
    c2.alignment = { horizontal: 'left', vertical: 'middle' };
    c2.font = { bold: true, size: 10 };
    c2.border = thinBorder;

    empRow.cells.forEach((cellData, dIdx) => {
      const startCol = 3 + dIdx * 4;

      if (cellData.isLeave) {
        sheet.mergeCells(3 + rIdx, startCol, 3 + rIdx, startCol + 3);
        const leaveCell = excelRow.getCell(startCol);
        leaveCell.value = 'Leave';
        leaveCell.font = { bold: true, size: 10, color: { argb: 'FF000000' } };
        leaveCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFF0000' } };
        leaveCell.alignment = { horizontal: 'center', vertical: 'middle' };
        for (let offset = 0; offset < 4; offset++) {
          excelRow.getCell(startCol + offset).border = thinBorder;
        }
        return;
      }

      const vals = [cellData.login, cellData.logout, cellData.permission, cellData.totalHrs];
      vals.forEach((val, offset) => {
        const cell = excelRow.getCell(startCol + offset);
        cell.value = val;
        cell.font = { size: 10 };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = thinBorder;
        if (offset === 2 && val) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
        }
      });
    });
  });

  sheet.getColumn(1).width = 6;
  sheet.getColumn(2).width = 22;
  for (let c = 3; c <= 2 + dates.length * 4; c++) {
    sheet.getColumn(c).width = 12;
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `login-report-${label}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
