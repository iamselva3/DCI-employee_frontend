import { useState } from 'react';
import { apiRequest } from '../api/client.js';
import { BrandLogo } from './BrandLogo.jsx';

export function LoginForm({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      localStorage.setItem('token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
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
              Sign in to clock in or manage requests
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
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: 18, fontSize: 12 }}>
          Default Admin: <strong>admin@company.com</strong> / <strong>admin123</strong>
        </p>
      </div>
    </div>
  );
}
