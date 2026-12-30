import { useEffect, useState } from 'react';
import { apiRequest } from '../api/client.js';

export function AdminDashboard({ currentUser }) {
  const [tab, setTab] = useState('permissions');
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

  async function loadAll() {
    const [empData, permData, attData] = await Promise.all([
      apiRequest('/admin/employees'),
      apiRequest('/permissions?scope=all'),
      apiRequest('/attendance?scope=all'),
    ]);
    setEmployees(empData.employees);
    setPermissions(permData.permissions);
    setAttendance(attData.records);
  }

  useEffect(() => {
    loadAll().catch((err) => setMessage({ type: 'error', text: err.message }));
  }, []);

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

  const pendingCount = permissions.filter((p) => p.status === 'pending').length;
  const today = new Date().toISOString().slice(0, 10);
  const clockedInToday = attendance.filter((a) => a.date === today).length;

  return (
    <div>
      {message.text && (
        <div className={`alert ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {message.text}
        </div>
      )}

      <div className="stats-grid">
        <div className="stat-card stagger-1">
          <div className="stat-label">Total Staff</div>
          <div className="stat-value">{employees.length}</div>
        </div>
        <div className="stat-card stagger-2">
          <div className="stat-label">Clocked In Today</div>
          <div className="stat-value">{clockedInToday}</div>
        </div>
        <div className="stat-card stagger-3">
          <div className="stat-label">Pending Permissions</div>
          <div className="stat-value">{pendingCount}</div>
        </div>
      </div>

      <div className="tabs">
        <button
          className={`tab ${tab === 'permissions' ? 'active' : ''}`}
          onClick={() => setTab('permissions')}
        >
          Permission Requests ({pendingCount})
        </button>
        <button
          className={`tab ${tab === 'employees' ? 'active' : ''}`}
          onClick={() => setTab('employees')}
        >
          Manage Employees ({employees.length})
        </button>
        <button
          className={`tab ${tab === 'attendance' ? 'active' : ''}`}
          onClick={() => setTab('attendance')}
        >
          Attendance Logs
        </button>
      </div>

      {tab === 'permissions' && (
        <div className="card tab-panel">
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
      )}

      {tab === 'employees' && (
        <div className="grid-2 tab-panel">
          <div className="card">
            <h2 className="card-title">Add New Employee</h2>
            <form onSubmit={handleAddEmployee} className="form-grid">
              <label>
                Full Name
                <input
                  required
                  placeholder="Jane Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  placeholder="jane@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  placeholder="Minimum 6 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              <label>
                Department
                <input
                  placeholder="Engineering"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </label>
              <label>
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
                        {emp.id !== currentUser.id ? (
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                          >
                            Delete
                          </button>
                        ) : (
                          <span className="muted">You</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="card tab-panel">
          <h2 className="card-title">All Attendance Logs</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Date</th>
                  <th>Clock In</th>
                  <th>Clock Out</th>
                  <th>Duration</th>
                </tr>
              </thead>
              <tbody>
                {attendance.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="muted">
                      No attendance logs yet.
                    </td>
                  </tr>
                ) : (
                  attendance.map((a) => (
                    <tr key={a.id}>
                      <td>{a.userName}</td>
                      <td>{a.date}</td>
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
