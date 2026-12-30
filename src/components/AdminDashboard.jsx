import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiRequest } from '../api/client.js';
import { ReportsTab } from './ReportsTab.jsx';
import { PayrollTab } from './PayrollTab.jsx';
import { toLocalIsoDate } from '../utils/exportAttendanceReport.js';

function groupAttendanceByDate(records) {
  const groups = new Map();
  for (const rec of records) {
    if (!groups.has(rec.date)) groups.set(rec.date, []);
    groups.get(rec.date).push(rec);
  }
  return Array.from(groups.entries()).sort(([a], [b]) => b.localeCompare(a));
}

export function AdminDashboard({ currentUser }) {
  const [tab, setTab] = useState('today');
  const [employees, setEmployees] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Add employee form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [role, setRole] = useState('employee');
  const [busy, setBusy] = useState(false);

  // Edit & View employee modal states
  const [editModal, setEditModal] = useState(null);
  const [viewModal, setViewModal] = useState(null);

  // Office & break settings form
  const [officeEnabled, setOfficeEnabled] = useState(false);
  const [officeName, setOfficeName] = useState('Main Office');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(100);
  const [lunchBreakLimitMinutes, setLunchBreakLimitMinutes] = useState(30);

  // Admin mark leave / permission form
  const [leaveEmployeeId, setLeaveEmployeeId] = useState('');
  const [leaveType, setLeaveType] = useState('Leave');
  const [leaveDate, setLeaveDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaveHours, setLeaveHours] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  async function loadAll() {
    const [empData, permData, attData, officeData] = await Promise.all([
      apiRequest('/admin/employees'),
      apiRequest('/permissions?scope=all'),
      apiRequest('/attendance?scope=all'),
      apiRequest('/admin/office-location'),
    ]);
    setEmployees(empData.employees);
    if (empData.employees.length > 0 && !leaveEmployeeId) {
      const firstEmp = empData.employees.find((e) => e.role === 'employee') || empData.employees[0];
      setLeaveEmployeeId(firstEmp.id);
    }
    setPermissions(permData.permissions);
    setAttendance(attData.records);
    if (officeData.office) {
      setOfficeEnabled(Boolean(officeData.office.enabled));
      setOfficeName(officeData.office.officeName || 'Main Office');
      setLatitude(officeData.office.latitude ? String(officeData.office.latitude) : '');
      setLongitude(officeData.office.longitude ? String(officeData.office.longitude) : '');
      setRadiusMeters(officeData.office.radiusMeters || 100);
      setLunchBreakLimitMinutes(officeData.office.lunchBreakLimitMinutes ?? 30);
    }
  }

  useEffect(() => {
    loadAll().catch((err) => setMessage({ type: 'error', text: err.message }));
  }, []);

  function startEditEmployee(emp) {
    setEditModal({
      id: emp.id,
      name: emp.name,
      email: emp.email,
      password: '',
      department: emp.department || 'General',
      role: emp.role,
    });
    setMessage({ type: '', text: '' });
  }

  async function handleAddEmployee(e) {
    e.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/admin/employees', {
        method: 'POST',
        body: JSON.stringify({ name, email, password, department, role }),
      });
      setName('');
      setEmail('');
      setPassword('');
      setMessage({ type: 'success', text: 'Employee added successfully!' });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleUpdateEmployee(e) {
    e.preventDefault();
    if (!editModal) return;
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      const payload = {
        name: editModal.name,
        email: editModal.email,
        department: editModal.department,
        role: editModal.role,
      };
      if (editModal.password.trim()) {
        payload.password = editModal.password;
      }
      await apiRequest(`/admin/employees/${editModal.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setEditModal(null);
      setMessage({ type: 'success', text: 'Employee updated successfully!' });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteEmployee(id, empName) {
    if (!window.confirm(`Delete ${empName}?`)) return;
    setMessage({ type: '', text: '' });
    try {
      await apiRequest(`/admin/employees/${id}`, { method: 'DELETE' });
      setMessage({ type: 'success', text: `Deleted ${empName}.` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function handleAssignPermission(e) {
    e.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/permissions/assign', {
        method: 'POST',
        body: JSON.stringify({
          employeeId: leaveEmployeeId,
          type: leaveType,
          date: leaveDate,
          hours: leaveHours,
          reason: leaveReason,
        }),
      });
      setLeaveHours('');
      setLeaveReason('');
      setMessage({ type: 'success', text: `${leaveType} marked for employee.` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewPermission(id, status) {
    setMessage({ type: '', text: '' });
    try {
      await apiRequest(`/permissions/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage({ type: 'success', text: `Permission ${status}.` });
      await loadAll();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setMessage({ type: 'error', text: 'Geolocation is not supported by your browser.' });
      return;
    }
    setMessage({ type: '', text: '' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setMessage({ type: 'success', text: 'Current coordinates captured. Click Save Office Location.' });
      },
      () => {
        setMessage({ type: 'error', text: 'Unable to get your location. Please allow location access.' });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function handleSaveOffice(e) {
    e.preventDefault();
    setBusy(true);
    setMessage({ type: '', text: '' });
    try {
      await apiRequest('/admin/office-location', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: officeEnabled,
          officeName,
          latitude: Number(latitude) || 0,
          longitude: Number(longitude) || 0,
          radiusMeters: Number(radiusMeters) || 100,
          lunchBreakLimitMinutes: Number(lunchBreakLimitMinutes) || 0,
        }),
      });
      setMessage({
        type: 'success',
        text: officeEnabled
          ? `Settings saved (Geofence ON, Lunch limit ${lunchBreakLimitMinutes} min).`
          : `Settings saved (Geofence OFF, Lunch limit ${lunchBreakLimitMinutes} min).`,
      });
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  }

  const today = toLocalIsoDate();
  const todayAttendance = useMemo(
    () => attendance.filter((a) => a.date === today),
    [attendance, today]
  );
  const groupedAttendance = useMemo(() => groupAttendanceByDate(attendance), [attendance]);
  const pendingPermissions = useMemo(
    () => permissions.filter((p) => p.status === 'pending'),
    [permissions]
  );

  return (
    <div>
      {message.text && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {message.text}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card stagger-1">
          <div className="stat-label">Today&apos;s Logins</div>
          <div className="stat-value">{todayAttendance.length}</div>
        </div>
        <div className="stat-card stagger-2">
          <div className="stat-label">Pending Permissions</div>
          <div className="stat-value">{pendingPermissions.length}</div>
        </div>
        <div className="stat-card stagger-3">
          <div className="stat-label">Total Staff</div>
          <div className="stat-value">{employees.length}</div>
        </div>
        <div className="stat-card stagger-4">
          <div className="stat-label">Office Geofence</div>
          <div className="stat-value" style={{ fontSize: 24, paddingTop: 8 }}>
            {officeEnabled ? `${radiusMeters}m` : 'Off'}
          </div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab ${tab === 'today' ? 'active' : ''}`}
          onClick={() => setTab('today')}
        >
          Today ({todayAttendance.length})
        </button>
        <button
          className={`tab ${tab === 'permissions' ? 'active' : ''}`}
          onClick={() => setTab('permissions')}
        >
          Permissions ({pendingPermissions.length})
        </button>
        <button
          className={`tab ${tab === 'attendance' ? 'active' : ''}`}
          onClick={() => setTab('attendance')}
        >
          Date-wise Logs
        </button>
        <button
          className={`tab ${tab === 'reports' ? 'active' : ''}`}
          onClick={() => setTab('reports')}
        >
          Export Reports
        </button>
        <button
          className={`tab ${tab === 'payroll' ? 'active' : ''}`}
          onClick={() => setTab('payroll')}
        >
          Monthly Payroll
        </button>
        <button
          className={`tab ${tab === 'employees' ? 'active' : ''}`}
          onClick={() => setTab('employees')}
        >
          Employees ({employees.length})
        </button>
        <button
          className={`tab ${tab === 'office' ? 'active' : ''}`}
          onClick={() => setTab('office')}
        >
          Office &amp; Break
        </button>
      </div>

      {tab === 'today' && (
        <div className="grid-2 tab-panel">
          <div className="card">
            <h2 className="card-title">Today&apos;s Logins ({today})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Clock In</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {todayAttendance.length === 0 ? (
                    <tr>
                      <td colSpan="3" className="muted">
                        No employees have clocked in today yet.
                      </td>
                    </tr>
                  ) : (
                    todayAttendance.map((a) => (
                      <tr key={a.id}>
                        <td>{a.userName}</td>
                        <td>{new Date(a.clockIn).toLocaleTimeString()}</td>
                        <td>
                          {a.clockOut ? (
                            `Out at ${new Date(a.clockOut).toLocaleTimeString()}`
                          ) : (
                            <span className="badge badge-approved">
                              <span className="live-dot" /> Active
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">Pending Permission Requests</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingPermissions.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="muted">
                        All permission requests are reviewed.
                      </td>
                    </tr>
                  ) : (
                    pendingPermissions.map((p) => (
                      <tr key={p.id}>
                        <td>
                          <div>{p.userName}</div>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {p.reason}
                          </div>
                        </td>
                        <td>{p.type}</td>
                        <td>{p.date}</td>
                        <td>
                          <div className="actions-row">
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => handleReviewPermission(p.id, 'approved')}
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleReviewPermission(p.id, 'rejected')}
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'permissions' && (
        <div className="tab-panel">
          <div className="card">
            <h2 className="card-title">Mark Leave / Permission for Employee</h2>
            <form onSubmit={handleAssignPermission} className="actions-row" style={{ alignItems: 'flex-end' }}>
              <label style={{ minWidth: 180, flex: 1 }}>
                Employee
                <select
                  required
                  value={leaveEmployeeId}
                  onChange={(e) => setLeaveEmployeeId(e.target.value)}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.email})
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ minWidth: 140 }}>
                Type
                <select value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                  <option value="Leave">Leave</option>
                  <option value="Half Day">Half Day</option>
                  <option value="Late Arrival">Late Arrival</option>
                  <option value="Early Exit">Early Exit</option>
                  <option value="Personal">Personal</option>
                </select>
              </label>

              <label style={{ minWidth: 150 }}>
                Date
                <input
                  type="date"
                  required
                  value={leaveDate}
                  onChange={(e) => setLeaveDate(e.target.value)}
                />
              </label>

              {leaveType !== 'Leave' && (
                <label style={{ minWidth: 130 }}>
                  Duration
                  <input
                    placeholder="e.g. 2 Hrs"
                    value={leaveHours}
                    onChange={(e) => setLeaveHours(e.target.value)}
                  />
                </label>
              )}

              <label style={{ minWidth: 180, flex: 1 }}>
                Reason (optional)
                <input
                  placeholder="Assigned by Admin"
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                />
              </label>

              <button type="submit" className="btn btn-primary" disabled={busy || !leaveEmployeeId}>
                {busy ? 'Saving...' : `Mark ${leaveType}`}
              </button>
            </form>
          </div>

          <div className="card">
            <h2 className="card-title">All Permission Requests</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {permissions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="muted">
                      No permission requests found.
                    </td>
                  </tr>
                ) : (
                  permissions.map((p) => (
                    <tr key={p.id}>
                      <td>{p.userName}</td>
                      <td>{p.date}</td>
                      <td>{p.type}</td>
                      <td>{p.reason}</td>
                      <td>
                        <span className={`badge badge-${p.status}`}>{p.status}</span>
                      </td>
                      <td>
                        {p.status === 'pending' ? (
                          <div className="actions-row">
                            <button
                              className="btn btn-success btn-sm"
                              onClick={() => handleReviewPermission(p.id, 'approved')}
                            >
                              Approve
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleReviewPermission(p.id, 'rejected')}
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="muted">Reviewed</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="tab-panel">
          {groupedAttendance.length === 0 ? (
            <div className="card">
              <p className="muted">No attendance logs yet.</p>
            </div>
          ) : (
            groupedAttendance.map(([dateKey, items]) => (
              <div className="card" key={dateKey}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <h2 className="card-title" style={{ marginBottom: 0 }}>
                    {dateKey}
                  </h2>
                  {dateKey === today && <span className="badge badge-approved">Today</span>}
                  <span className="muted" style={{ fontSize: 13 }}>
                    {items.length} {items.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Clock In</th>
                        <th>Clock Out</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((a) => (
                        <tr key={a.id}>
                          <td>{a.userName}</td>
                          <td>{new Date(a.clockIn).toLocaleTimeString()}</td>
                          <td>
                            {a.clockOut ? (
                              new Date(a.clockOut).toLocaleTimeString()
                            ) : (
                              <span className="badge badge-approved">
                                <span className="live-dot" /> Active
                              </span>
                            )}
                          </td>
                          <td>{a.totalMinutes ? `${a.totalMinutes} min` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'employees' && (
        <div className="tab-panel">
          <div className="card">
            <h2 className="card-title">Add New Employee</h2>
            <form onSubmit={handleAddEmployee} className="actions-row" style={{ alignItems: 'flex-end' }}>
              <label style={{ minWidth: 160, flex: 1 }}>
                Full Name
                <input
                  required
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label style={{ minWidth: 190, flex: 1 }}>
                Email
                <input
                  type="email"
                  required
                  placeholder="jane@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label style={{ minWidth: 170, flex: 1 }}>
                Password
                <input
                  type="password"
                  required
                  placeholder="Min 6 chars"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label style={{ minWidth: 140 }}>
                Department
                <input
                  placeholder="General"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </label>
              <label style={{ minWidth: 120 }}>
                Role
                <select value={role} onChange={(e) => setRole(e.target.value)}>
                  <option value="employee">Employee</option>
                  <option value="admin">Admin</option>
                </select>
              </label>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Adding...' : 'Add Employee'}
              </button>
            </form>
          </div>

          <div className="card">
            <h2 className="card-title">Employee Directory</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Department</th>
                    <th>Role</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {employees.map((emp) => (
                    <tr key={emp.id}>
                      <td>{emp.name}</td>
                      <td>{emp.email}</td>
                      <td>{emp.department}</td>
                      <td>{emp.role}</td>
                      <td>
                        <div className="actions-row">
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => setViewModal(emp)}
                          >
                            View
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => startEditEmployee(emp)}
                          >
                            Edit
                          </button>
                          {emp.id !== currentUser.id ? (
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                            >
                              Delete
                            </button>
                          ) : (
                            <span className="muted" style={{ alignSelf: 'center', fontSize: 12 }}>You</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <ReportsTab
          employees={employees}
          attendance={attendance}
          permissions={permissions}
        />
      )}

      {tab === 'payroll' && (
        <PayrollTab
          employees={employees}
          attendance={attendance}
          permissions={permissions}
        />
      )}

      {tab === 'office' && (
        <div className="card tab-panel" style={{ maxWidth: 560 }}>
          <h2 className="card-title">Office &amp; Lunch Break Settings</h2>
          <p className="muted" style={{ marginBottom: 16 }}>
            Configure the allowed lunch break limit (excess minutes are deducted from working hours) and optional office geofence.
          </p>

          <form onSubmit={handleSaveOffice} className="form-grid">
            <label>
              Allowed Lunch Break (minutes)
              <input
                type="number"
                min="0"
                max="240"
                required
                value={lunchBreakLimitMinutes}
                onChange={(e) => setLunchBreakLimitMinutes(e.target.value)}
              />
            </label>
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={officeEnabled}
                onChange={(e) => setOfficeEnabled(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--primary)' }}
              />
              <span>
                <strong>Require Office Location for Employee Login</strong>
                <span className="muted" style={{ display: 'block', fontSize: 12 }}>
                  {officeEnabled
                    ? 'ON — Employees must be within the allowed radius.'
                    : 'OFF — Employees can log in from anywhere.'}
                </span>
              </span>
            </label>

            <label>
              Office Name
              <input
                required={officeEnabled}
                value={officeName}
                onChange={(e) => setOfficeName(e.target.value)}
                placeholder="Main Office"
              />
            </label>

            <div className="grid-2">
              <label>
                Latitude
                <input
                  type="number"
                  step="any"
                  required={officeEnabled}
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g. 13.082680"
                />
              </label>

              <label>
                Longitude
                <input
                  type="number"
                  step="any"
                  required={officeEnabled}
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g. 80.270718"
                />
              </label>
            </div>

            <label>
              Allowed Radius (meters)
              <input
                type="number"
                min="10"
                max="10000"
                required
                value={radiusMeters}
                onChange={(e) => setRadiusMeters(e.target.value)}
              />
            </label>

            <div className="actions-row" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleUseCurrentLocation}
              >
                Use My Current Location
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving...' : 'Save Office Location'}
              </button>
            </div>
          </form>
        </div>
      )}

      {editModal &&
        createPortal(
          <div className="modal-backdrop" onClick={() => setEditModal(null)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-header">
                <div>
                  <h2 className="card-title" style={{ marginBottom: 2 }}>
                    Edit Employee
                  </h2>
                  <p className="muted" style={{ fontSize: 12 }}>
                    ID: <code>{editModal.id}</code>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEditModal(null)}
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleUpdateEmployee} className="form-grid">
                <label>
                  Full Name
                  <input
                    required
                    value={editModal.name}
                    onChange={(e) => setEditModal({ ...editModal, name: e.target.value })}
                  />
                </label>

                <label>
                  Email
                  <input
                    type="email"
                    required
                    value={editModal.email}
                    onChange={(e) => setEditModal({ ...editModal, email: e.target.value })}
                  />
                </label>

                <label>
                  New Password (optional)
                  <input
                    type="password"
                    placeholder="Leave blank to keep current password"
                    value={editModal.password}
                    onChange={(e) => setEditModal({ ...editModal, password: e.target.value })}
                  />
                </label>

                <div className="grid-2">
                  <label>
                    Department
                    <input
                      value={editModal.department}
                      onChange={(e) => setEditModal({ ...editModal, department: e.target.value })}
                    />
                  </label>

                  <label>
                    Role
                    <select
                      value={editModal.role}
                      onChange={(e) => setEditModal({ ...editModal, role: e.target.value })}
                    >
                      <option value="employee">Employee</option>
                      <option value="admin">Admin</option>
                    </select>
                  </label>
                </div>

                <div className="actions-row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setEditModal(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    {busy ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {viewModal &&
        (() => {
          const empAtt = attendance.filter((a) => a.userId === viewModal.id);
          const empPerms = permissions.filter((p) => p.userId === viewModal.id);
          const totalMins = empAtt.reduce((s, a) => s + (a.totalMinutes || 0), 0);
          const totalExcessLunch = empAtt.reduce((s, a) => s + (a.excessLunchMinutes || 0), 0);
          const approvedLeaves = empPerms.filter(
            (p) => p.status === 'approved' && p.type === 'Leave'
          ).length;

          return createPortal(
            <div className="modal-backdrop" onClick={() => setViewModal(null)}>
              <div
                className="modal-card"
                style={{ maxWidth: 640 }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-header">
                  <div>
                    <h2 className="card-title" style={{ marginBottom: 2 }}>
                      {viewModal.name}
                    </h2>
                    <p className="muted" style={{ fontSize: 13 }}>
                      {viewModal.email} • <span className="role-pill">{viewModal.role}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setViewModal(null)}
                  >
                    ✕
                  </button>
                </div>

                <div
                  className="grid-2"
                  style={{
                    gap: 12,
                    padding: 14,
                    borderRadius: 10,
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    marginBottom: 16,
                    fontSize: 13,
                  }}
                >
                  <div>
                    <span className="muted">Employee ID:</span>{' '}
                    <code>{viewModal.id}</code>
                  </div>
                  <div>
                    <span className="muted">Department:</span>{' '}
                    <strong>{viewModal.department || 'General'}</strong>
                  </div>
                  <div>
                    <span className="muted">Joined:</span>{' '}
                    <strong>
                      {viewModal.createdAt
                        ? new Date(viewModal.createdAt).toLocaleDateString()
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span className="muted">Days Present:</span>{' '}
                    <strong>{empAtt.length}</strong>
                  </div>
                  <div>
                    <span className="muted">Total Working Hrs:</span>{' '}
                    <strong>{(totalMins / 60).toFixed(2)} hrs</strong>
                  </div>
                  <div>
                    <span className="muted">Approved Leaves / Excess Lunch:</span>{' '}
                    <strong>
                      {approvedLeaves} leaves • {totalExcessLunch}m deducted
                    </strong>
                  </div>
                </div>

                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                  Recent Attendance
                </h3>
                <div className="table-wrap" style={{ marginBottom: 16 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>In</th>
                        <th>Lunch</th>
                        <th>Out</th>
                        <th>Hrs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {empAtt.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="muted">
                            No attendance records yet.
                          </td>
                        </tr>
                      ) : (
                        empAtt.slice(0, 5).map((a) => (
                          <tr key={a.id}>
                            <td>{a.date}</td>
                            <td>{new Date(a.clockIn).toLocaleTimeString()}</td>
                            <td>{a.lunchMinutes ? `${a.lunchMinutes}m` : '—'}</td>
                            <td>
                              {a.clockOut
                                ? new Date(a.clockOut).toLocaleTimeString()
                                : 'Active'}
                            </td>
                            <td>{a.totalMinutes ? (a.totalMinutes / 60).toFixed(2) : '—'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <h3 style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>
                  Recent Permissions &amp; Leaves
                </h3>
                <div className="table-wrap" style={{ marginBottom: 16 }}>
                  <table>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Reason</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {empPerms.length === 0 ? (
                        <tr>
                          <td colSpan="4" className="muted">
                            No permission requests yet.
                          </td>
                        </tr>
                      ) : (
                        empPerms.slice(0, 5).map((p) => (
                          <tr key={p.id}>
                            <td>{p.date}</td>
                            <td>{p.type}</td>
                            <td>{p.reason}</td>
                            <td>
                              <span className={`badge badge-${p.status}`}>{p.status}</span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="actions-row" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      const emp = viewModal;
                      setViewModal(null);
                      startEditEmployee(emp);
                    }}
                  >
                    Edit Employee
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setViewModal(null)}
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()}
    </div>
  );
}
