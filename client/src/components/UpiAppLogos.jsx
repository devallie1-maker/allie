export default function UpiAppLogos({ compact = false }) {
  const pillStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    padding: compact ? '4px 8px' : '6px 11px',
    borderRadius: 999,
    border: '1px solid rgba(54, 18, 40, 0.12)',
    background: '#ffffff',
    fontSize: compact ? 10 : 11,
    fontWeight: 700,
    color: '#231622',
    boxShadow: '0 2px 8px rgba(35, 22, 34, 0.04)',
    whiteSpace: 'nowrap',
  };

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
      {/* Official UPI Mark */}
      <span style={pillStyle} title="Unified Payments Interface (UPI)">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M13 3L6 14h5l-1 7 8-12h-5l0-6z" fill="#097939" />
          <path d="M16 5l-3 5h4l-3 6 6-9h-4V5z" fill="#ED752E" opacity="0.9" />
        </svg>
        UPI
      </span>

      {/* Google Pay */}
      <span style={pillStyle} title="Google Pay">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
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
        GPay
      </span>

      {/* PhonePe */}
      <span style={pillStyle} title="PhonePe">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="10" fill="#5F259F" />
          <path
            d="M14.8 7.5H9.5v2h2.1v6.2h2V13h1.2c1.7 0 2.9-1.1 2.9-2.7 0-1.7-1.2-2.8-2.9-2.8zm-.2 3.8h-1V9.3h1c.7 0 1.2.4 1.2 1 0 .6-.5 1-1.2 1z"
            fill="#fff"
          />
        </svg>
        PhonePe
      </span>

      {/* Paytm */}
      <span style={pillStyle} title="Paytm">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="4" width="20" height="16" rx="4" fill="#00BAF2" />
          <path d="M6 12h12M12 7v10" stroke="#002970" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        Paytm
      </span>

      {/* BHIM */}
      <span style={pillStyle} title="BHIM UPI">
        <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 3L5 14h6l-1 7 9-12h-6l-1-6z" fill="#FF6F00" />
          <path d="M15 5l-3 5h5l-4 7 6-9h-4V5z" fill="#138808" />
        </svg>
        BHIM
      </span>
    </div>
  );
}

