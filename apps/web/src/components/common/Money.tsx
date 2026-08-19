import { formatCurrency } from '@estore/utils';

export function Money({
  value,
  currency = 'SAR',
  className,
}: {
  value: number;
  currency?: string;
  className?: string;
}) {
  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums' }}>
      {formatCurrency(value, currency)}
    </span>
  );
}
