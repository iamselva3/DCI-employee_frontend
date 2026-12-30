import ExcelJS from 'exceljs';

export async function exportPayrollTemplate({ month, employees, attendance, permissions, savedPayroll = [] }) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(`Payroll ${month}`);

  const savedMap = new Map(savedPayroll.map((p) => [String(p.employeeId), p]));

  const headers = [
    'S.No',
    'Employee ID',
    'Name',
    'Email',
    'Department',
    'Present Days',
    'Approved Leaves',
    'Total Working Hrs',
    'Basic Salary',
    'Allowances',
    'Bonus',
    'Deductions',
    'Net Pay',
    'Notes',
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1B4332' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });

  employees.forEach((emp, idx) => {
    const empAtt = attendance.filter((a) => a.userId === emp.id && a.date.startsWith(month));
    const empLeaves = permissions.filter(
      (p) => p.userId === emp.id && p.status === 'approved' && p.type === 'Leave' && p.date.startsWith(month)
    );
    const totalHrs = (empAtt.reduce((sum, a) => sum + (a.totalMinutes || 0), 0) / 60).toFixed(2);
    const saved = savedMap.get(String(emp.id));

    const basic = saved?.basicSalary ?? 0;
    const allowances = saved?.allowances ?? 0;
    const bonus = saved?.bonus ?? 0;
    const deductions = saved?.deductions ?? 0;
    const netPay = saved?.netPay ?? basic + allowances + bonus - deductions;

    const row = sheet.getRow(idx + 2);
    row.height = 20;
    const vals = [
      idx + 1,
      emp.id,
      emp.name,
      emp.email,
      emp.department || 'General',
      empAtt.length,
      empLeaves.length,
      Number(totalHrs),
      basic,
      allowances,
      bonus,
      deductions,
      netPay,
      saved?.notes || '',
    ];
    vals.forEach((v, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      cell.value = v;
      cell.font = { size: 10 };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD4CFC4' } },
        left: { style: 'thin', color: { argb: 'FFD4CFC4' } },
        bottom: { style: 'thin', color: { argb: 'FFD4CFC4' } },
        right: { style: 'thin', color: { argb: 'FFD4CFC4' } },
      };
    });
  });

  sheet.columns = [
    { width: 6 },
    { width: 26 },
    { width: 22 },
    { width: 26 },
    { width: 16 },
    { width: 13 },
    { width: 15 },
    { width: 17 },
    { width: 14 },
    { width: 13 },
    { width: 12 },
    { width: 13 },
    { width: 14 },
    { width: 22 },
  ];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `payroll-template-${month}.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function parsePayrollExcel(file) {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('No worksheet found in uploaded Excel file');

  const headerMap = new Map();
  const headerRow = sheet.getRow(1);
  headerRow.eachCell((cell, colNumber) => {
    const key = String(cell.value || '').trim().toLowerCase();
    if (key) headerMap.set(key, colNumber);
  });

  const col = (name) => headerMap.get(name.toLowerCase());
  const idCol = col('employee id');
  const nameCol = col('name');
  if (!idCol && !nameCol) {
    throw new Error('Invalid template: missing "Employee ID" or "Name" column');
  }

  const rows = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const employeeId = idCol ? String(row.getCell(idCol).value || '').trim() : '';
    const name = nameCol ? String(row.getCell(nameCol).value || '').trim() : '';
    if (!employeeId && !name) return;

    const num = (colName) => {
      const c = col(colName);
      if (!c) return 0;
      const v = row.getCell(c).value;
      const n = Number(typeof v === 'object' && v?.result !== undefined ? v.result : v);
      return Number.isFinite(n) ? n : 0;
    };

    const str = (colName) => {
      const c = col(colName);
      return c ? String(row.getCell(c).value || '').trim() : '';
    };

    const basicSalary = num('basic salary');
    const allowances = num('allowances');
    const bonus = num('bonus');
    const deductions = num('deductions');
    const rawNet = num('net pay');
    const netPay = rawNet || basicSalary + allowances + bonus - deductions;

    rows.push({
      employeeId: employeeId || name,
      name,
      email: str('email'),
      department: str('department') || 'General',
      basicSalary,
      allowances,
      bonus,
      deductions,
      netPay,
      notes: str('notes'),
    });
  });

  return rows;
}
