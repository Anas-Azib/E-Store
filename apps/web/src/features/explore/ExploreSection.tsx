import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal } from 'lucide-react';
import type { ProductFilters, ProductSort } from '@estore/types';
import { Button, ErrorState, Input, Pagination, useDebouncedValue } from '@estore/ui';
import { useAsync } from '../../hooks/useAsync';
import { catalogService } from '../../services';
import { CategoryStrip } from '../../components/product/CategoryStrip';
import { FilterRail } from '../../components/product/FilterRail';
import { ProductGrid } from '../../components/product/ProductGrid';

const PAGE_SIZE = 12;

/**
 * The store itself. Filter state lives in the URL so a filtered view can be
 * shared, bookmarked and restored after a reload.
 */
export function ExploreSection() {
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState(params.get('q') ?? '');
  const debouncedSearch = useDebouncedValue(searchDraft, 320);

  const filters = useMemo<ProductFilters>(() => {
    const number = (key: string) => {
      const value = params.get(key);
      return value !== null && value !== '' ? Number(value) : undefined;
    };
    const category = params.get('category');
    const brand = params.get('brand');
    const type = params.get('type');
    const minPrice = number('min_price');
    const maxPrice = number('max_price');

    return {
      ...(debouncedSearch ? { q: debouncedSearch } : {}),
      ...(category ? { category } : {}),
      ...(brand ? { brand } : {}),
      ...(type === 'physical' || type === 'digital' ? { type } : {}),
      ...(minPrice !== undefined ? { min_price: minPrice } : {}),
      ...(maxPrice !== undefined ? { max_price: maxPrice } : {}),
      ...(params.get('in_stock') === 'true' ? { in_stock: true } : {}),
      sort: (params.get('sort') as ProductSort | null) ?? 'newest',
      page: number('page') ?? 1,
      page_size: PAGE_SIZE,
    };
  }, [params, debouncedSearch]);

  const categories = useAsync(() => catalogService.categories(), []);
  const facets = useAsync(() => catalogService.facets(), []);
  const filterKey = JSON.stringify(filters);
  const products = useAsync((signal) => catalogService.products(filters, signal), [filterKey]);

  const updateFilters = useCallback(
    (next: Partial<ProductFilters>) => {
      const merged = new URLSearchParams(params);
      for (const [key, value] of Object.entries(next)) {
        if (value === undefined || value === '' || value === false) merged.delete(key);
        else merged.set(key, String(value));
      }
      if (!('page' in next)) merged.delete('page');
      setParams(merged, { replace: true });
    },
    [params, setParams],
  );

  const resetFilters = useCallback(() => {
    setSearchDraft('');
    setParams(new URLSearchParams(), { replace: true });
  }, [setParams]);

  const changePage = useCallback(
    (page: number) => {
      updateFilters({ page });
      document
        .getElementById('explore')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [updateFilters],
  );

  return (
    <section className="explore" id="explore" aria-label="Explore products">
      <div className="explore__inner">
        <header className="explore__head">
          <div>
            <p className="u-eyebrow">Explore</p>
            <h2 className="explore__title">The whole catalogue</h2>
            <p className="explore__lede">
              Hardware you can hold and codes that arrive in your account. Filter by category,
              brand, price or availability — every card shows live stock.
            </p>
          </div>

          <div className="explore__search">
            <Input
              type="search"
              placeholder="Search by name, brand or SKU…"
              aria-label="Search products"
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
              icon={<Search size={16} />}
            />
          </div>
        </header>

        {categories.data ? (
          <CategoryStrip
            categories={categories.data}
            activeSlug={filters.category}
            onSelect={(slug) => updateFilters({ category: slug, page: 1 })}
          />
        ) : null}

        <div className="explore__toolbar">
          <Button
            className="explore__filters-toggle"
            variant="outline"
            size="sm"
            leftIcon={<SlidersHorizontal size={14} />}
            onClick={() => setFiltersOpen((open) => !open)}
            aria-expanded={filtersOpen}
          >
            {filtersOpen ? 'Hide filters' : 'Filters'}
          </Button>
        </div>

        <div className="explore__layout" data-filters-open={filtersOpen ? 'true' : undefined}>
          <FilterRail
            categories={categories.data ?? []}
            facets={facets.data}
            filters={filters}
            onChange={updateFilters}
            onReset={resetFilters}
            resultCount={products.data?.total ?? null}
          />

          <div className="explore__results">
            {products.error && !products.data ? (
              <ErrorState message={products.error} onRetry={products.reload} />
            ) : (
              <>
                <ProductGrid
                  products={products.data?.items ?? []}
                  loading={products.loading}
                  skeletonCount={PAGE_SIZE}
                  emptyAction={
                    <Button variant="secondary" onClick={resetFilters}>
                      Clear filters
                    </Button>
                  }
                />
                {products.data && products.data.total > PAGE_SIZE ? (
                  <Pagination
                    page={products.data.page}
                    totalPages={products.data.total_pages}
                    total={products.data.total}
                    pageSize={products.data.page_size}
                    onPageChange={changePage}
                    label="products"
                  />
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
