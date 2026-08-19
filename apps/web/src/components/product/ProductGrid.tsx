import { useRef } from 'react';
import type { ProductWithRelations } from '@estore/types';
import { EmptyState, Skeleton, useGsapContext } from '@estore/ui';
import { PackageSearch } from 'lucide-react';
import { ScrollTrigger, gsap, prefersReducedMotion } from '../../lib/gsap';
import { ProductCard } from './ProductCard';

export interface ProductGridProps {
  products: ProductWithRelations[];
  loading?: boolean;
  skeletonCount?: number;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
}

export function ProductGrid({
  products,
  loading = false,
  skeletonCount = 8,
  emptyTitle = 'No products match those filters',
  emptyMessage = 'Try widening the price range, clearing a brand, or switching category.',
  emptyAction,
}: ProductGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);

  useGsapContext(
    () => {
      if (loading || products.length === 0 || prefersReducedMotion()) return;
      const cards = gsap.utils.toArray<HTMLElement>('[data-product-card]');
      if (cards.length === 0) return;

      // `batch` + `gsap.from` deliberately: the cards' resting state is visible,
      // and the tween animates *from* hidden when they scroll in. A `fromTo`
      // would pre-hide every card, so anything that stopped the trigger from
      // firing would leave the grid permanently blank.
      ScrollTrigger.batch(cards, {
        start: 'top 92%',
        once: true,
        onEnter: (batch) =>
          gsap.from(batch, {
            opacity: 0,
            y: 22,
            duration: 0.5,
            // Grid-aware stagger on the y axis: every card on the same row
            // shares a delay, so a row can never be caught mid-flight with its
            // cards at different heights. A flat stagger made the grid look
            // misaligned for the whole length of the animation.
            stagger: { each: 0.07, grid: 'auto', axis: 'y', from: 'start' },
            ease: 'power3.out',
            overwrite: true,
            clearProps: 'transform,opacity',
          }),
      });
    },
    gridRef,
    [products, loading],
  );

  if (loading && products.length === 0) {
    return (
      <div className="pgrid" ref={gridRef} aria-busy="true">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <div className="pcard pcard--skeleton" key={index}>
            <Skeleton height={190} radius="0" />
            <div className="pcard__body">
              <Skeleton width="40%" height={11} />
              <Skeleton width="85%" height={17} />
              <Skeleton width="60%" height={12} />
              <Skeleton width="35%" height={20} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        message={emptyMessage}
        icon={<PackageSearch size={22} aria-hidden="true" />}
        {...(emptyAction ? { action: emptyAction } : {})}
      />
    );
  }

  return (
    <div className="pgrid" ref={gridRef}>
      {products.map((product, index) => (
        <ProductCard key={product.id} product={product} index={index} />
      ))}
    </div>
  );
}
