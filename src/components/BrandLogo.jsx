export function BrandLogo({ size = 40, animated = false }) {
  return (
    <img
      src="/dci-logo.jpg"
      alt="DCI Technologies"
      style={{
        height: size,
        width: size,
        objectFit: 'contain',
        borderRadius: 10,
        background: '#ffffff',
        padding: 3,
        border: '1px solid var(--border)',
        display: 'block',
      }}
      className={animated ? 'brand-logo-img is-animated' : 'brand-logo-img'}
    />
  );
}
