import { useEffect, useState } from 'react';
import { apiRequest } from './api/client.js';
import { LoginForm } from './components/LoginForm.jsx';
import { EmployeeDashboard } from './components/EmployeeDashboard.jsx';
import { AdminDashboard } from './components/AdminDashboard.jsx';
import { BrandLogo } from './components/BrandLogo.jsx';
import { SplashScreen } from './components/SplashScreen.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [splashVisible, setSplashVisible] = useState(true);
  const [splashExiting, setSplashExiting] = useState(false);
  const [adminView, setAdminView] = useState('admin');

  useEffect(() => {
    const minSplash = new Promise((resolve) => setTimeout(resolve, 1150));
    const token = localStorage.getItem('token');

    const authCheck = token
      ? apiRequest('/auth/me')
          .then((data) => setUser(data.user))
          .catch(() => localStorage.removeItem('token'))
      : Promise.resolve();

    Promise.all([minSplash, authCheck]).finally(() => {
      setChecking(false);
      setSplashExiting(true);
      setTimeout(() => setSplashVisible(false), 450);
    });
  }, []);

  function handleLogout() {
    localStorage.removeItem('token');
    setUser(null);
  }

  return (
    <>
      {splashVisible && <SplashScreen exiting={splashExiting} />}

      {!checking && !user && (
        <div className="app-shell">
          <LoginForm onLogin={setUser} />
        </div>
      )}

      {!checking && user && (
        <div className="app-shell" key={user.id}>
          <header className="topbar">
            <div className="brand">
              <BrandLogo size={38} />
              <div>
                <div className="brand-title">DCI Portal</div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {user.department}
                </div>
              </div>
            </div>

            <div className="user-meta">
              <span className="user-name">{user.name}</span>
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

          <div key={adminView} className="tab-panel">
            {user.role === 'admin' && adminView === 'admin' ? (
              <AdminDashboard currentUser={user} />
            ) : (
              <EmployeeDashboard />
            )}
          </div>
        </div>
      )}
    </>
  );
}
