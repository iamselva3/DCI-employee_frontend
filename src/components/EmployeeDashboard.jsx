import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';
import { toLocalIsoDate } from '../utils/exportAttendanceReport.js';

const PERMISSION_TYPES = ['Leave', 'Late Arrival', 'Early Exit', 'Half Day', 'Personal'];

export function EmployeeDashboard() {
  const [now, setNow] = useState(new Date());
  const [attendance, setAttendance] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [type, setType] = useState('Leave');
  const [date, setDate] = useState(toLocalIsoDate());
  const [hours, setHours] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function loadData() {
    const [attData, permData] = await Promise.all([
      apiRequest('/attendance'),
      apiRequest('/permissions'),
    ]);
    setAttendance(attData.records);
    setPermissions(permData.permissions);
  }

  useEffect(() => {
    loadData().catch((err) => setMessage({ type: 'error', text: err.message }));
  }, []);

  const today = toLocalIsoDate();
  const todayRecord = attendance.find((r) => r.date === today);

  async function handleClockIn() {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/attendance/clock-in', { method: 'POST' });
      setMessage({ type: 'success', text: 'Clocked in successfully!' });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleClockOut() {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/attendance/clock-out', { method: 'POST' });
      setMessage({ type: 'success', text: 'Clocked out successfully!' });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleStartLunch() {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/attendance/lunch-start', { method: 'POST' });
      setMessage({ type: 'success', text: 'Lunch break started!' });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleEndLunch() {
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/attendance/lunch-end', { method: 'POST' });
      setMessage({ type: 'success', text: 'Lunch break ended!' });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyPermission(e) {
    e.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/permissions', {
        method: 'POST',
        body: JSON.stringify({ type, date, hours, reason }),
      });
      setHours('');
      setReason('');
      setMessage({ type: 'success', text: 'Permission request submitted!' });
      await loadData();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      {message.text && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {message.text}
        </div>
      )}

      <div className="grid-2">
        <div className="card stagger-1">
          <h2 className="card-title">Today&apos;s Attendance</h2>
          <p className="muted">{now.toDateString()}</p>
          <div className="clock-display">{now.toLocaleTimeString()}</div>

          {todayRecord ? (
            <div className="muted" style={{ marginBottom: 16 }}>
              <div>
                Clock In: <strong>{new Date(todayRecord.clockIn).toLocaleTimeString()}</strong>
                {todayRecord.clockOut && (
                  <>
                    {' '}• Clock Out: <strong>{new Date(todayRecord.clockOut).toLocaleTimeString()}</strong> (
                    {todayRecord.totalMinutes} min)
                  </>
                )}
              </div>
              {todayRecord.lunchStart && (
                <div style={{ marginTop: 4 }}>
                  Lunch:{' '}
                  {todayRecord.lunchEnd ? (
                    <>
                      <strong>{todayRecord.lunchMinutes} min</strong>
                      {todayRecord.excessLunchMinutes > 0 && (
                        <span style={{ color: 'var(--danger)' }}>
                          {' '}({todayRecord.excessLunchMinutes} min deducted)
                        </span>
                      )}
                    </>
                  ) : (
                    <strong>In progress since {new Date(todayRecord.lunchStart).toLocaleTimeString()}</strong>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="muted" style={{ marginBottom: 16 }}>
              You have not clocked in yet today.
            </p>
          )}

          <div className="actions-row">
            <button
              className="btn btn-success"
              onClick={handleClockIn}
              disabled={busy || Boolean(todayRecord)}
            >
              Clock In
            </button>
            <button
              className="btn btn-ghost"
              onClick={handleStartLunch}
              disabled={busy || !todayRecord || Boolean(todayRecord?.clockOut) || Boolean(todayRecord?.lunchStart)}
            >
              Start Lunch
            </button>
            <button
              className="btn btn-ghost"
              onClick={handleEndLunch}
              disabled={busy || !todayRecord?.lunchStart || Boolean(todayRecord?.lunchEnd) || Boolean(todayRecord?.clockOut)}
            >
              End Lunch
            </button>
            <button
              className="btn btn-danger"
              onClick={handleClockOut}
              disabled={busy || !todayRecord || Boolean(todayRecord?.clockOut)}
            >
              Clock Out
            </button>
          </div>
        </div>

        <div className="card stagger-2">
          <h2 className="card-title">Apply for Permission</h2>
          <form onSubmit={handleApplyPermission} className="form-grid">
            <label>
              Permission Type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {PERMISSION_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Date
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            </label>

            {type !== 'Leave' && (
              <label>
                Permission Duration (optional)
                <input
                  placeholder="e.g. 1 Hr, 2 Hrs, 1.30 Hr"
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                />
              </label>
            )}

            <label>
              Reason
              <textarea
                rows="3"
                required
                placeholder="Briefly describe your request..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>

            <button type="submit" className="btn btn-primary" disabled={busy}>
              Submit Request
            </button>
          </form>
        </div>
      </div>

      <div className="card stagger-3">
        <h2 className="card-title">My Permission Requests</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Admin Note</th>
              </tr>
            </thead>
            <tbody>
              {permissions.length === 0 ? (
                <tr>
                  <td colSpan="5" className="muted">
                    No permission requests yet.
                  </td>
                </tr>
              ) : (
                permissions.map((p) => (
                  <tr key={p.id}>
                    <td>{p.date}</td>
                    <td>{p.type}</td>
                    <td>{p.reason}</td>
                    <td>
                      <span className={`badge badge-${p.status}`}>{p.status}</span>
                    </td>
                    <td>{p.adminNote || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card stagger-4">
        <h2 className="card-title">Attendance History</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Clock In</th>
                <th>Lunch</th>
                <th>Clock Out</th>
                <th>Working Hrs</th>
              </tr>
            </thead>
            <tbody>
              {attendance.length === 0 ? (
                <tr>
                  <td colSpan="5" className="muted">
                    No attendance records yet.
                  </td>
                </tr>
              ) : (
                attendance.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.date}{' '}
                      {a.date === today && (
                        <span className="badge badge-approved" style={{ marginLeft: 6 }}>
                          Today
                        </span>
                      )}
                    </td>
                    <td>{new Date(a.clockIn).toLocaleTimeString()}</td>
                    <td>
                      {a.lunchMinutes
                        ? `${a.lunchMinutes}m${a.excessLunchMinutes ? ` (-${a.excessLunchMinutes}m)` : ''}`
                        : a.lunchStart
                        ? 'On lunch'
                        : '—'}
                    </td>
                    <td>
                      {a.clockOut ? (
                        new Date(a.clockOut).toLocaleTimeString()
                      ) : (
                        <span className="badge badge-approved">
                          <span className="live-dot" /> Active
                        </span>
                      )}
                    </td>
                    <td>{a.totalMinutes ? `${(a.totalMinutes / 60).toFixed(2)} hrs (${a.totalMinutes}m)` : '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
