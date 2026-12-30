import { BrandLogo } from './BrandLogo.jsx';

export function SplashScreen({ exiting }) {
  return (
    <div className={`splash-screen ${exiting ? 'is-exiting' : ''}`} role="status" aria-live="polite">
      <div className="splash-inner">
        <div className="splash-logo-wrap">
          <BrandLogo size={64} animated />
        </div>
        <h1 className="splash-title">DCI Portal</h1>
        <p className="splash-subtitle">Workforce &amp; Attendance</p>
        <div className="splash-bar">
          <div className="splash-bar-fill" />
        </div>
      </div>
    </div>
  );
}
