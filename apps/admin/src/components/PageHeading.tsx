import type { ReactNode } from 'react';

export function PageHeading({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="admin-head">
      <div>
        <h1 className="admin-head__title">{title}</h1>
        {description ? <p className="admin-head__desc">{description}</p> : null}
      </div>
      {actions ? <div className="admin-head__actions">{actions}</div> : null}
    </header>
  );
}
