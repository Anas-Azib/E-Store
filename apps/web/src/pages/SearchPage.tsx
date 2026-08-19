import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Clock, Search as SearchIcon, Sparkles, X } from 'lucide-react';
import { Button, EmptyState, ErrorState, Input, useDebouncedValue, useGsapContext } from '@estore/ui';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { catalogService } from '../services';
import { PageHeader } from '../components/common/PageHeader';
import { ProductGrid } from '../components/product/ProductGrid';

const RECENT_KEY = 'techplus.recent-searches';
const MAX_RECENT = 6;

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
  } catch {
    return [];
  }
}

export function SearchPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [params, setParams] = useSearchParams();
  const [term, setTerm] = useState(params.get('q') ?? '');
  const [recent, setRecent] = useState<string[]>(readRecent);
  const debounced = useDebouncedValue(term.trim(), 350);

  usePageMeta('Search — techPlus', 'Search the catalogue by name, brand, SKU or description.');

  const results = useAsync(
    (signal) =>
      debounced.length >= 2
        ? catalogService.products({ q: debounced, page_size: 24 }, signal)
        : Promise.resolve(null),
    [debounced],
  );

  const categories = useAsync(() => catalogService.categories(), []);
  const featured = useAsync(() => catalogService.featured(4), []);

  // Remember searches that actually returned something.
  useEffect(() => {
    if (!debounced || debounced.length < 2) return;
    if (!results.data || results.data.total === 0) return;
    setRecent((current) => {
      const next = [debounced, ...current.filter((item) => item !== debounced)].slice(0, MAX_RECENT);
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }, [debounced, results.data]);

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (term.trim()) next.set('q', term.trim());
    else next.delete('q');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  useGsapContext(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from('[data-search-reveal]', {
        opacity: 0,
        y: 16,
        duration: 0.5,
        stagger: 0.05,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    },
    rootRef,
    [],
  );

  const clearRecent = useCallback(() => {
    window.localStorage.removeItem(RECENT_KEY);
    setRecent([]);
  }, []);

  const hasQuery = debounced.length >= 2;
  const total = results.data?.total ?? 0;

  const summary = useMemo(() => {
    if (!hasQuery) return 'Type at least two characters to search.';
    if (results.loading) return 'Searching…';
    return `${total} ${total === 1 ? 'result' : 'results'} for “${debounced}”`;
  }, [hasQuery, results.loading, total, debounced]);

  return (
    <div className="page" ref={rootRef}>
      <PageHeader
        eyebrow="Search"
        title="Find a part or a code"
        lede="Searches run across product names, brands, SKUs and descriptions."
      />

      <div className="search-bar" data-search-reveal>
        <Input
          type="search"
          autoFocus
          placeholder="Try “RTX”, “DDR5”, “Windows” or a SKU…"
          aria-label="Search the catalogue"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          icon={<SearchIcon size={17} />}
          action={
            term ? (
              <Button size="sm" variant="ghost" onClick={() => setTerm('')} aria-label="Clear search">
                <X size={15} />
              </Button>
            ) : undefined
          }
        />
        <p className="search-bar__summary" aria-live="polite">
          {summary}
        </p>
      </div>

      {!hasQuery ? (
        <div className="search-idle" data-search-reveal>
          {recent.length > 0 ? (
            <section className="search-block">
              <header className="section-heading">
                <h2>
                  <Clock size={15} aria-hidden="true" /> Recent searches
                </h2>
                <Button size="sm" variant="ghost" onClick={clearRecent}>
                  Clear
                </Button>
              </header>
              <div className="frail__chips">
                {recent.map((item) => (
                  <button key={item} type="button" className="es-chip" onClick={() => setTerm(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {categories.data && categories.data.length > 0 ? (
            <section className="search-block">
              <header className="section-heading">
                <h2>Browse by category</h2>
              </header>
              <div className="frail__chips">
                {categories.data.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className="es-chip"
                    onClick={() => setTerm(category.name)}
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {featured.data && featured.data.length > 0 ? (
            <section className="search-block">
              <header className="section-heading">
                <h2>
                  <Sparkles size={15} aria-hidden="true" /> Popular right now
                </h2>
              </header>
              <ProductGrid products={featured.data} skeletonCount={4} />
            </section>
          ) : null}
        </div>
      ) : results.error ? (
        <ErrorState message={results.error} onRetry={results.reload} />
      ) : results.data && results.data.items.length === 0 && !results.loading ? (
        <EmptyState
          title={`Nothing matched “${debounced}”`}
          message="Check the spelling, try a shorter term, or browse the categories instead."
          icon={<SearchIcon size={22} aria-hidden="true" />}
          action={
            <Button variant="secondary" onClick={() => setTerm('')}>
              Clear search
            </Button>
          }
        />
      ) : (
        <ProductGrid products={results.data?.items ?? []} loading={results.loading} skeletonCount={8} />
      )}
    </div>
  );
}
