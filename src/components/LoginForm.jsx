import { useState } from 'react';
import { apiRequest } from '../api/client.js';
import { BrandLogo } from './BrandLogo.jsx';

function getCurrentCoordinates() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      () => {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            }),
          () => resolve(null),
          { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
        );
      },
      { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
    );
  });
}

export function LoginForm({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    setStatusNote('Signing in...');

    try {
      const cfg = await apiRequest('/auth/login-config').catch(() => ({ requireLocation: false }));
      let coords = null;
      if (cfg.requireLocation) {
        setStatusNote('Checking office location...');
        coords = await getCurrentCoordinates();
        setStatusNote('Signing in...');
      }

      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          ...(coords
            ? {
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy,
              }
            : {}),
        }),
      });
      localStorage.setItem('token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setStatusNote('');
    }
  }

  return (
    <div className="login-wrap">
      <div className="card">
        <div className="brand" style={{ marginBottom: 22 }}>
          <BrandLogo size={44} />
          <div>
            <h1 className="login-heading">DCI Employee Portal</h1>
            <p className="muted" style={{ fontSize: 13 }}>
              Sign in to your workspace
            </p>
          </div>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} className="form-grid">
          <label>
            Email
            <input
              type="email"
              required
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label>
            Password
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? statusNote || 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
