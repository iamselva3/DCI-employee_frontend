import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { toLocalIsoDate } from '../utils/exportAttendanceReport.js';
import { exportPayrollTemplate, parsePayrollExcel } from '../utils/payrollExcel.js';

export function PayrollTab({ employees, attendance, permissions }) {
  const [month, setMonth] = useState(toLocalIsoDate().slice(0, 7));
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const fileInputRef = useRef(null);

  async function loadPayroll(targetMonth) {
    setLoading(true);
    try {
      const data = await apiRequest(`/admin/payroll?month=${targetMonth}`);
      setRecords(data.records || []);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPayroll(month);
  }, [month]);

  async function handleExportTemplate() {
    setStatusMsg({ type: '', text: '' });
    await exportPayrollTemplate({
      month,
      employees,
      attendance,
      permissions,
      savedPayroll: records,
    });
    setStatusMsg({ type: 'success', text: `Exported payroll template for ${month}.` });
  }

  async function handleImportFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg({ type: '', text: '' });
    setLoading(true);
    try {
      const rows = await parsePayrollExcel(file);
      if (rows.length === 0) {
        throw new Error('No payroll rows found in the uploaded file.');
      }
      const data = await apiRequest('/admin/payroll/import', {
        method: 'POST',
        body: JSON.stringify({ month, rows }),
      });
      setRecords(data.records || []);
      setStatusMsg({
        type: 'success',
        text: `Imported ${data.records.length} payroll records for ${month}.`,
      });
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
      e.target.value = '';
    }
  }

  const totalNetPay = records.reduce((s, r) => s + (Number(r.netPay) || 0), 0);

  return (
    <div className="tab-panel">
      {statusMsg.text && (
        <div className={`alert ${statusMsg.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {statusMsg.text}
        </div>
      )}

      <div className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 18,
          }}
        >
          <div>
            <h2 className="card-title" style={{ marginBottom: 4 }}>
              Monthly Payroll ({month})
            </h2>
            <p className="muted">
              Export the Excel template with attendance &amp; leave counts, fill salaries, and import it back.
            </p>
          </div>

          <div className="actions-row" style={{ alignItems: 'flex-end' }}>
            <label style={{ minWidth: 160 }}>
              Payroll Month
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>

            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleExportTemplate}
              disabled={loading}
            >
              Export Template (.xlsx)
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
            >
              {loading ? 'Processing...' : 'Import Payroll (.xlsx)'}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>S.No</th>
                <th>Name</th>
                <th>Department</th>
                <th>Basic</th>
                <th>Allowances</th>
                <th>Bonus</th>
                <th>Deductions</th>
                <th>Net Pay</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {records.length === 0 ? (
                <tr>
                  <td colSpan="9" className="muted">
                    No payroll imported for {month} yet. Click <strong>Export Template (.xlsx)</strong>, fill it in, and click <strong>Import Payroll (.xlsx)</strong>.
                  </td>
                </tr>
              ) : (
                records.map((r, idx) => (
                  <tr key={r.employeeId || idx}>
                    <td>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{r.name}</td>
                    <td>{r.department}</td>
                    <td>{r.basicSalary}</td>
                    <td>{r.allowances}</td>
                    <td>{r.bonus}</td>
                    <td>{r.deductions}</td>
                    <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{r.netPay}</td>
                    <td>{r.notes || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
            {records.length > 0 && (
              <tfoot>
                <tr>
                  <td colSpan="7" style={{ textAlign: 'right', fontWeight: 700 }}>
                    Total Net Pay
                  </td>
                  <td colSpan="2" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {totalNetPay.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
