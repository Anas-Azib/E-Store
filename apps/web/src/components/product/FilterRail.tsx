import { useMemo } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import type { CatalogFacets, Category, ProductFilters, ProductSort } from '@estore/types';
import { Button, Checkbox, Select } from '@estore/ui';

export interface FilterRailProps {
  categories: Category[];
  facets: CatalogFacets | null;
  filters: ProductFilters;
  onChange: (next: Partial<ProductFilters>) => void;
  onReset: () => void;
  resultCount: number | null;
}

const SORT_OPTIONS: Array<{ value: ProductSort; label: string }> = [
  { value: 'newest', label: 'Featured first' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name: A to Z' },
  { value: 'name_desc', label: 'Name: Z to A' },
];

export function FilterRail({
  categories,
  facets,
  filters,
  onChange,
  onReset,
  resultCount,
}: FilterRailProps) {
  const activeCount = useMemo(() => {
    let count = 0;
    if (filters.category) count += 1;
    if (filters.brand) count += 1;
    if (filters.type) count += 1;
    if (filters.in_stock) count += 1;
    if (filters.min_price !== undefined || filters.max_price !== undefined) count += 1;
    return count;
  }, [filters]);

  const brandOptions = useMemo(
    () => [
      { value: '', label: 'All brands' },
      ...(facets?.brands ?? []).map((brand) => ({ value: brand, label: brand })),
    ],
    [facets],
  );

  return (
    <aside className="frail" aria-label="Product filters">
      <header className="frail__head">
        <h2 className="frail__title">
          <SlidersHorizontal size={15} aria-hidden="true" />
          Filters
          {activeCount > 0 ? <span className="frail__count">{activeCount}</span> : null}
        </h2>
        {activeCount > 0 ? (
          <Button size="sm" variant="ghost" onClick={onReset} leftIcon={<X size={13} />}>
            Clear
          </Button>
        ) : null}
      </header>

      <div className="frail__group">
        <p className="frail__label">Category</p>
        <div className="frail__chips">
          <button
            type="button"
            className="es-chip"
            data-active={!filters.category ? 'true' : undefined}
            onClick={() => onChange({ category: undefined, page: 1 })}
          >
            All
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              className="es-chip"
              data-active={filters.category === category.slug ? 'true' : undefined}
              onClick={() =>
                onChange({
                  category: filters.category === category.slug ? undefined : category.slug,
                  page: 1,
                })
              }
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="frail__group">
        <p className="frail__label">Product type</p>
        <div className="frail__chips">
          {[
            { value: undefined, label: 'Everything' },
            { value: 'physical' as const, label: 'Physical' },
            { value: 'digital' as const, label: 'Digital' },
          ].map((option) => (
            <button
              key={option.label}
              type="button"
              className="es-chip"
              data-active={filters.type === option.value ? 'true' : undefined}
              onClick={() => onChange({ type: option.value, page: 1 })}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="frail__group">
        <Select
          label="Brand"
          options={brandOptions}
          value={filters.brand ?? ''}
          onChange={(event) =>
            onChange({ brand: event.target.value || undefined, page: 1 })
          }
        />
      </div>

      <div className="frail__group">
        <p className="frail__label">Price range (SAR)</p>
        <div className="frail__range">
          <input
            className="es-input"
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={facets ? String(facets.price_range.min) : 'Min'}
            aria-label="Minimum price"
            value={filters.min_price ?? ''}
            onChange={(event) =>
              onChange({
                min_price: event.target.value ? Number(event.target.value) : undefined,
                page: 1,
              })
            }
          />
          <span aria-hidden="true">–</span>
          <input
            className="es-input"
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={facets ? String(facets.price_range.max) : 'Max'}
            aria-label="Maximum price"
            value={filters.max_price ?? ''}
            onChange={(event) =>
              onChange({
                max_price: event.target.value ? Number(event.target.value) : undefined,
                page: 1,
              })
            }
          />
        </div>
      </div>

      <div className="frail__group">
        <Checkbox
          checked={filters.in_stock === true}
          onChange={(checked) => onChange({ in_stock: checked ? true : undefined, page: 1 })}
          label="In stock only"
        />
      </div>

      <div className="frail__group">
        <Select
          label="Sort by"
          options={SORT_OPTIONS}
          value={filters.sort ?? 'newest'}
          onChange={(event) => onChange({ sort: event.target.value as ProductSort, page: 1 })}
        />
      </div>

      {resultCount !== null ? (
        <p className="frail__result">
          {resultCount} {resultCount === 1 ? 'product' : 'products'}
        </p>
      ) : null}
    </aside>
  );
}
