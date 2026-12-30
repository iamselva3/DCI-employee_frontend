import { useEffect, useState } from 'react';
import { apiRequest } from './api/client.js';
import { LoginForm } from './components/LoginForm.jsx';
import { EmployeeDashboard } from './components/EmployeeDashboard.jsx';
import { AdminDashboard } from './components/AdminDashboard.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [adminView, setAdminView] = useState('admin');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setChecking(false);
      return;
    }

    apiRequest('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setChecking(false));
  }, []);

  function handleLogout() {
    localStorage.removeItem('token');
    setUser(null);
  }

  if (checking) {
    return (
      <div className="app-shell">
        <p className="muted">Loading...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app-shell">
        <LoginForm onLogin={setUser} />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-badge">EP</div>
          <div>
            <strong>Employee Portal</strong>
            <div className="muted" style={{ fontSize: 12 }}>
              {user.department}
            </div>
          </div>
        </div>

        <div className="user-meta">
          <span>{user.name}</span>
          <span className="role-pill">{user.role}</span>
          {user.role === 'admin' && (
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => setAdminView(adminView === 'admin' ? 'employee' : 'admin')}
            >
              {adminView === 'admin' ? 'My Clock-In View' : 'Admin View'}
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {user.role === 'admin' && adminView === 'admin' ? (
        <AdminDashboard currentUser={user} />
      ) : (
        <EmployeeDashboard />
      )}
    </div>
  );
}
