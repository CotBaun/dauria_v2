export function MeanderDivider({ maxWidth = 340 }: { maxWidth?: number }) {
  return (
    <div
      aria-hidden="true"
      style={{
        display: 'flex',
        justifyContent: 'center',
        paddingBlock: '10px',
      }}
    >
      <svg
        width={maxWidth}
        height="14"
        viewBox="0 0 340 14"
        fill="none"
        style={{ maxWidth: '72%', height: 'auto', opacity: 0.48 }}
      >
        <pattern id="steppe-meander" x="0" y="0" width="20" height="14" patternUnits="userSpaceOnUse">
          <path
            d="M0 12 H14 V2 H4 V8 H10 V5"
            stroke="var(--border-ornament)"
            strokeWidth="1.15"
            fill="none"
          />
          <path d="M14 12 H20" stroke="var(--border-ornament)" strokeWidth="1.15" />
        </pattern>
        <rect x="0" y="0" width="340" height="14" fill="url(#steppe-meander)" />
      </svg>
    </div>
  );
}
