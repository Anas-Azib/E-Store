import { useState, type ReactNode } from 'react';
import { ImageIcon } from 'lucide-react';

export interface PlaceholderImageProps {
  /** What the real asset will be, e.g. "PRODUCT IMAGE". */
  label?: string;
  /** Extra context shown under the label, e.g. the product name. */
  caption?: string;
  ratio?: string;
  icon?: ReactNode;
  className?: string;
}

/**
 * Deliberate, self-describing placeholder. Every product ships with one of
 * these until real photography is dropped into Supabase Storage, so an empty
 * slot is always obvious rather than looking like a broken image.
 */
export function PlaceholderImage({
  label = 'PRODUCT IMAGE',
  caption,
  ratio = '4 / 3',
  icon,
  className = '',
}: PlaceholderImageProps) {
  return (
    <div
      className={`es-placeholder-img ${className}`.trim()}
      style={{ ['--placeholder-ratio' as string]: ratio }}
      role="img"
      aria-label={caption ? `${label}: ${caption}` : label}
    >
      <span className="es-placeholder-img__inner">
        {icon ?? <ImageIcon size={22} aria-hidden="true" />}
        <span className="es-placeholder-img__label">{label}</span>
        {caption ? <span className="es-placeholder-img__caption">{caption}</span> : null}
      </span>
    </div>
  );
}

export interface SmartImageProps {
  src: string | null | undefined;
  alt: string;
  /** Shown while loading and whenever `src` is missing or fails. */
  placeholderLabel?: string;
  placeholderCaption?: string;
  ratio?: string;
  cover?: boolean;
  className?: string;
  loading?: 'eager' | 'lazy';
}

/**
 * Renders a real image when one exists and falls back to the labelled
 * placeholder otherwise — including when a remote URL 404s.
 */
export function SmartImage({
  src,
  alt,
  placeholderLabel,
  placeholderCaption,
  ratio = '4 / 3',
  cover = false,
  className = '',
  loading = 'lazy',
}: SmartImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <PlaceholderImage
        {...(placeholderLabel ? { label: placeholderLabel } : {})}
        {...(placeholderCaption ? { caption: placeholderCaption } : {})}
        ratio={ratio}
        className={className}
      />
    );
  }

  return (
    <div
      className={`es-smart-img ${cover ? 'es-smart-img--cover' : ''} ${className}`.trim()}
      style={{ aspectRatio: ratio }}
    >
      {!loaded ? (
        <span className="es-skeleton" style={{ position: 'absolute', inset: 0 }} aria-hidden="true" />
      ) : null}
      <img
        src={src}
        alt={alt}
        loading={loading}
        decoding="async"
        data-loaded={loaded ? 'true' : 'false'}
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function Avatar({ src, name, size = 'md', className = '' }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const label = (name ?? '').trim();
  const monogram =
    label
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || '·';

  return (
    <span
      className={`es-avatar ${size !== 'md' ? `es-avatar--${size}` : ''} ${className}`.trim()}
      aria-hidden={label ? undefined : 'true'}
      title={label || undefined}
    >
      {src && !failed ? (
        <img src={src} alt={label ? `${label}'s avatar` : ''} onError={() => setFailed(true)} />
      ) : (
        monogram
      )}
    </span>
  );
}
