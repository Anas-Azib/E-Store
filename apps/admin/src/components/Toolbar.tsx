import type { ReactNode } from 'react';
import { Search } from 'lucide-react';
import { Input } from '@estore/ui';

export interface ToolbarProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
  };
  filters?: ReactNode;
  actions?: ReactNode;
}

export function Toolbar({ search, filters, actions }: ToolbarProps) {
  return (
    <div className="toolbar">
      {search ? (
        <div className="toolbar__search">
          <Input
            type="search"
            value={search.value}
            onChange={(event) => search.onChange(event.target.value)}
            placeholder={search.placeholder ?? 'Search…'}
            aria-label={search.placeholder ?? 'Search'}
            icon={<Search size={15} />}
          />
        </div>
      ) : null}
      {filters ? <div className="toolbar__filters">{filters}</div> : null}
      {actions ? <div className="toolbar__actions">{actions}</div> : null}
    </div>
  );
}
