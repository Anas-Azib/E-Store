import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
  flat?: boolean;
  children: ReactNode;
}

export function Card({ padded = false, flat = false, className = '', children, ...rest }: CardProps) {
  const classes = ['es-card', padded ? 'es-card--pad' : '', flat ? 'es-card--flat' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <div className={classes} {...rest}>
      {children}
    </div>
  );
}

export interface CardHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}

export function CardHeader({ title, subtitle, actions }: CardHeaderProps) {
  return (
    <div className="es-card__header">
      <div>
        <h3 className="es-card__title">{title}</h3>
        {subtitle ? <p className="es-card__subtitle">{subtitle}</p> : null}
      </div>
      {actions ? <div className="u-row" style={{ gap: 'var(--space-2)' }}>{actions}</div> : null}
    </div>
  );
}

export function CardBody({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`es-card__body ${className}`.trim()}>{children}</div>;
}

export function CardFooter({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`es-card__footer ${className}`.trim()}>{children}</div>;
}
