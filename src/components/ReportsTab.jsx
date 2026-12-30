import { useMemo, useState } from 'react';
import {
  buildReportMatrix,
  exportAttendanceExcel,
  formatReportDateHeader,
  getDatesInRange,
} from '../utils/exportAttendanceReport.js';

function getWeekRange(anchorDate) {
  const dt = new Date(`${anchorDate}T00:00:00`);
  const day = dt.getDay(); // 0 Sun .. 6 Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(dt);
  mon.setDate(dt.getDate() + diffToMon);
  const fri = new Date(mon);
  fri.setDate(mon.getDate() + 4);
  return {
    start: mon.toISOString().slice(0, 10),
    end: fri.toISOString().slice(0, 10),
  };
}

function getMonthRange(ym) {
  const [y, m] = ym.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    start: `${ym}-01`,
    end: `${ym}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function ReportsTab({ employees, attendance, permissions }) {
  const today = new Date().toISOString().slice(0, 10);
  const [filterMode, setFilterMode] = useState('weekly');
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [monthValue, setMonthValue] = useState(today.slice(0, 7));
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [exporting, setExporting] = useState(false);

  const { dates, rangeLabel } = useMemo(() => {
    if (filterMode === 'weekly') {
      const { start, end } = getWeekRange(weekAnchor);
      return { dates: getDatesInRange(start, end), rangeLabel: `${start}_to_${end}` };
    }
    if (filterMode === 'monthly') {
      const { start, end } = getMonthRange(monthValue);
      return { dates: getDatesInRange(start, end), rangeLabel: monthValue };
    }
    const safeEnd = toDate >= fromDate ? toDate : fromDate;
    return { dates: getDatesInRange(fromDate, safeEnd), rangeLabel: `${fromDate}_to_${safeEnd}` };
  }, [filterMode, weekAnchor, monthValue, fromDate, toDate]);

  const matrix = useMemo(
    () => buildReportMatrix({ employees, attendance, permissions, dates }),
    [employees, attendance, permissions, dates]
  );

  async function handleExport() {
    setExporting(true);
    try {
      await exportAttendanceExcel({
        employees,
        attendance,
        permissions,
        dates,
        label: rangeLabel,
      });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="tab-panel">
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
              Login &amp; Attendance Report
            </h2>
            <p className="muted">Filter by week, month, or custom dates and export to Excel.</p>
          </div>

          <button
            className="btn btn-primary"
            onClick={handleExport}
            disabled={exporting || dates.length === 0}
          >
            {exporting ? 'Generating Excel...' : 'Export Excel (.xlsx)'}
          </button>
        </div>

        <div className="actions-row" style={{ alignItems: 'flex-end', marginBottom: 18 }}>
          <label style={{ minWidth: 160 }}>
            Filter By
            <select value={filterMode} onChange={(e) => setFilterMode(e.target.value)}>
              <option value="weekly">Weekly (Mon–Fri)</option>
              <option value="monthly">Monthly</option>
              <option value="datewise">Date-wise Range</option>
            </select>
          </label>

          {filterMode === 'weekly' && (
            <label style={{ minWidth: 180 }}>
              Pick Any Date in Week
              <input
                type="date"
                value={weekAnchor}
                onChange={(e) => setWeekAnchor(e.target.value)}
              />
            </label>
          )}

          {filterMode === 'monthly' && (
            <label style={{ minWidth: 180 }}>
              Select Month
              <input
                type="month"
                value={monthValue}
                onChange={(e) => setMonthValue(e.target.value)}
              />
            </label>
          )}

          {filterMode === 'datewise' && (
            <>
              <label style={{ minWidth: 160 }}>
                From Date
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                />
              </label>
              <label style={{ minWidth: 160 }}>
                To Date
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                />
              </label>
            </>
          )}
        </div>

        <div className="table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                <th rowSpan="2">S.No</th>
                <th rowSpan="2">Name</th>
                {dates.map((d) => (
                  <th key={d} colSpan="4" style={{ textAlign: 'center', borderLeft: '1px solid var(--border)' }}>
                    {formatReportDateHeader(d)}
                  </th>
                ))}
              </tr>
              <tr>
                {dates.map((d) => (
                  <>
                    <th key={`${d}-in`} style={{ borderLeft: '1px solid var(--border)' }}>Login Time</th>
                    <th key={`${d}-out`}>Logout Time</th>
                    <th key={`${d}-perm`}>Permission</th>
                    <th key={`${d}-hrs`}>Total Hrs</th>
                  </>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr key={row.id}>
                  <td>{row.sno}</td>
                  <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{row.name}</td>
                  {row.cells.map((cell, i) =>
                    cell.isLeave ? (
                      <td
                        key={i}
                        colSpan="4"
                        style={{
                          background: '#dc2626',
                          color: '#ffffff',
                          fontWeight: 700,
                          textAlign: 'center',
                          borderLeft: '1px solid var(--border)',
                        }}
                      >
                        Leave
                      </td>
                    ) : (
                      <>
                        <td key={`${i}-in`} style={{ borderLeft: '1px solid var(--border)', whiteSpace: 'nowrap' }}>
                          {cell.login}
                        </td>
                        <td key={`${i}-out`} style={{ whiteSpace: 'nowrap' }}>{cell.logout}</td>
                        <td
                          key={`${i}-perm`}
                          style={{
                            background: cell.permission ? '#fef08a' : undefined,
                            fontWeight: cell.permission ? 600 : undefined,
                            textAlign: 'center',
                          }}
                        >
                          {cell.permission}
                        </td>
                        <td key={`${i}-hrs`} style={{ textAlign: 'center' }}>{cell.totalHrs}</td>
                      </>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
