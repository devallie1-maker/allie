function buildAppUpiLink(upiIntent, scheme) {
  if (!upiIntent) return '';
  if (scheme === 'upi') return upiIntent;
  return upiIntent.replace(/^upi:\/\/pay/i, `${scheme}://pay`);
}

export default function UpiAppLogos({ compact = false, upiIntent = '', onDesktopHint }) {
  const isInteractive = Boolean(upiIntent);

  const pillStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    padding: compact ? '5px 10px' : '8px 14px',
    borderRadius: 999,
    border: isInteractive
      ? '1px solid rgba(54, 18, 40, 0.2)'
      : '1px solid rgba(54, 18, 40, 0.12)',
    background: '#ffffff',
    fontSize: compact ? 11 : 12,
    fontWeight: 700,
    color: '#1f1720',
    boxShadow: isInteractive
      ? '0 4px 12px rgba(35, 22, 34, 0.08)'
      : '0 2px 8px rgba(35, 22, 34, 0.04)',
    whiteSpace: 'nowrap',
    textDecoration: 'none',
    cursor: isInteractive ? 'pointer' : 'default',
    transition: 'transform 0.15s ease, box-shadow 0.15s ease',
  };

  const apps = [
    {
      id: 'gpay',
      name: 'Google Pay',
      scheme: 'tez://upi',
      href: upiIntent ? upiIntent.replace(/^upi:\/\/pay/i, 'tez://upi/pay') : '',
      icon: (
        <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M21.8 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.5c-.2 1.2-.9 2.3-2 3v2.5h3.2c1.9-1.7 3.1-4.3 3.1-7.3z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.7 0 5-.9 6.7-2.5l-3.2-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.3H2.9v2.6C4.6 19.8 8 22 12 22z"
          />
          <path
            fill="#FBBC05"
            d="M6.2 13.7c-.2-.6-.3-1.1-.3-1.7s.1-1.2.3-1.7V7.7H2.9C2.3 9 2 10.5 2 12s.3 3 .9 4.3l3.3-2.6z"
          />
          <path
            fill="#EA4335"
            d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9C17 2.9 14.7 2 12 2 8 2 4.6 4.2 2.9 7.7l3.3 2.6C7 7.8 9.3 6 12 6z"
          />
        </svg>
      ),
      label: <span>GPay</span>,
    },
    {
      id: 'phonepe',
      name: 'PhonePe',
      href: buildAppUpiLink(upiIntent, 'phonepe'),
      icon: (
        <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="11" fill="#5F259F" />
          <path
            d="M15.6 8.2c0-.5-.4-.9-.9-.9h-1.6L11.2 5l-1.5 1 1.3 1.3H8.2v1.6h1.3v3.5c0 1.8 1 2.9 2.7 2.9.6 0 1.1-.1 1.5-.3v2.5h1.8V9.8h.1V8.2zm-1.9 5c-.3.2-.7.3-1.1.3-.8 0-1.3-.5-1.3-1.4V8.9h2.4v4.3z"
            fill="#FFFFFF"
          />
        </svg>
      ),
      label: <span style={{ color: '#5F259F' }}>PhonePe</span>,
    },
    {
      id: 'paytm',
      name: 'Paytm',
      href: buildAppUpiLink(upiIntent, 'paytmmp'),
      icon: (
        <svg width={compact ? 18 : 20} height={compact ? 16 : 18} viewBox="0 0 28 20" aria-hidden="true">
          <rect width="28" height="20" rx="4" fill="#F0F9FF" stroke="#BAE6FD" />
          <text
            x="4"
            y="13.5"
            fontFamily="Arial, sans-serif"
            fontSize="8.5"
            fontWeight="800"
            fill="#002970"
          >
            Pay
          </text>
          <text
            x="17.5"
            y="13.5"
            fontFamily="Arial, sans-serif"
            fontSize="7.5"
            fontWeight="800"
            fill="#00BAF2"
          >
            tm
          </text>
        </svg>
      ),
      label: (
        <span>
          <span style={{ color: '#002970' }}>Pay</span>
          <span style={{ color: '#00BAF2' }}>tm</span>
        </span>
      ),
    },
    {
      id: 'bhim',
      name: 'BHIM UPI',
      href: buildAppUpiLink(upiIntent, 'upi'),
      icon: (
        <svg width={compact ? 16 : 18} height={compact ? 16 : 18} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12.5 2L5 14.5h6.2L9.8 22 19 10.5h-6L12.5 2z" fill="#FF6F00" />
          <path d="M15.8 4.2l-3.4 5.6h5.1L13 18.2l6.8-8.7h-4.4l.4-5.3z" fill="#138808" />
        </svg>
      ),
      label: (
        <span>
          <span style={{ color: '#FF6F00' }}>BHIM</span>{' '}
          <span style={{ color: '#138808' }}>UPI</span>
        </span>
      ),
    },
  ];

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: compact ? 'flex-start' : 'center',
        gap: compact ? 6 : 8,
      }}
      aria-label="Supported UPI Apps"
    >
      {apps.map((app) =>
        isInteractive ? (
          <a
            key={app.id}
            href={app.href}
            style={pillStyle}
            title={`Pay with ${app.name}`}
            onClick={() => {
              if (onDesktopHint) onDesktopHint(app.name);
            }}
          >
            {app.icon}
            {app.label}
          </a>
        ) : (
          <span key={app.id} style={pillStyle} title={app.name}>
            {app.icon}
            {app.label}
          </span>
        )
      )}
    </div>
  );
}
