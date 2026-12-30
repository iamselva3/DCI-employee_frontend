export function BrandLogo({ size = 36, animated = false }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={animated ? 'brand-logo-svg is-animated' : 'brand-logo-svg'}
      aria-label="DCI Portal Logo"
    >
      <rect width="40" height="40" rx="10" fill="#1B4332" />
      <path
        d="M12 28V14C12 12.8954 12.8954 12 14 12H20C24.4183 12 28 15.5817 28 20C28 24.4183 24.4183 28 20 28H12Z"
        stroke="#F7F5F0"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="logo-stroke"
      />
      <path
        d="M17.5 16.5V20.5L20.5 22.5"
        stroke="#D97706"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="logo-hand"
      />
      <circle cx="29" cy="11" r="2.2" fill="#D97706" className="logo-dot" />
    </svg>
  );
}
