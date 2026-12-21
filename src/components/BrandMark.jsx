// Glossy Frutiger Aero glass orb cradling the open-book NotesHub emblem.
export default function BrandMark({ compact = false }) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span
        className="aero-orb-badge h-9 w-9 shrink-0"
        style={{
          background:
            'linear-gradient(155deg, #62d8ff 0%, #1182eb 48%, #0a68b8 68%, #27c774 100%)',
        }}
        aria-hidden="true"
      >
        <svg
          width="18"
          height="16"
          viewBox="0 0 28 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,30,70,0.45)]"
        >
          <path
            d="M2.5 3.5C2.5 2.4 3.4 1.5 4.5 1.5C7.9 1.5 11.4 2.8 13.4 4.8V21.5C11.1 19.6 7.8 18.6 4.5 18.6C3.4 18.6 2.5 17.7 2.5 16.6V3.5Z"
            fill="#ffffff"
            fillOpacity="0.96"
          />
          <path
            d="M25.5 3.5C25.5 2.4 24.6 1.5 23.5 1.5C20.1 1.5 16.6 2.8 14.6 4.8V21.5C16.9 19.6 20.2 18.6 23.5 18.6C24.6 18.6 25.5 17.7 25.5 16.6V3.5Z"
            fill="#dffaff"
            fillOpacity="0.92"
          />
        </svg>
      </span>
      {!compact && (
        <span
          className="font-sans text-[1.15rem] font-bold tracking-[-0.025em]"
          style={{ color: 'var(--text-primary)' }}
        >
          NotesHub
        </span>
      )}
    </span>
  );
}
