import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info' | 'solid';

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
  title?: string;
}

export function Badge({ children, tone = 'neutral', dot, icon, className = '', title }: BadgeProps) {
  const classes = ['es-badge', tone !== 'neutral' ? `es-badge--${tone}` : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <span className={classes} title={title}>
      {dot ? <span className="es-badge__dot" aria-hidden="true" /> : icon}
      {children}
    </span>
  );
}
