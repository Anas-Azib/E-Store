export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="wordmark" data-compact={compact ? 'true' : undefined}>
      <span className="wordmark__mark" aria-hidden="true">
        <svg viewBox="0 0 32 32" width="26" height="26" role="presentation">
          <rect width="32" height="32" rx="9" fill="var(--accent)" />
          <path
            d="M9 21.5V10.5h5.4a3.6 3.6 0 0 1 0 7.2H12v3.8H9Zm3-6.2h2.2a1.4 1.4 0 0 0 0-2.8H12v2.8Z"
            fill="var(--accent-text)"
          />
          <path d="M20 12.2h2.5v2.3h2.6v2.3h-2.6v2.3H20v-2.3h-2.6v-2.3H20v-2.3Z" fill="var(--accent-text)" />
        </svg>
      </span>
      {!compact ? (
        <span className="wordmark__text">
          tech<span className="wordmark__accent">Plus</span>
        </span>
      ) : null}
    </span>
  );
}
