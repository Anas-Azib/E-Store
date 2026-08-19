import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorState, LoadingBlock } from '@estore/ui';
import { useAsync } from '../../hooks/useAsync';
import { catalogService } from '../../services';
import { ProductGrid } from '../../components/product/ProductGrid';

/** A short editorial row of featured stock, shown before the full catalogue. */
export function FeaturedRow() {
  const featured = useAsync(() => catalogService.featured(4), []);

  if (featured.loading) {
    return (
      <section className="featured" aria-label="Featured products">
        <div className="featured__inner">
          <LoadingBlock label="Loading featured products…" />
        </div>
      </section>
    );
  }

  if (featured.error) {
    return (
      <section className="featured" aria-label="Featured products">
        <div className="featured__inner">
          <ErrorState
            title="Featured products are unavailable"
            message={featured.error}
            onRetry={featured.reload}
          />
        </div>
      </section>
    );
  }

  if (!featured.data || featured.data.length === 0) return null;

  return (
    <section className="featured" aria-label="Featured products">
      <div className="featured__inner">
        <header className="section-heading">
          <div>
            <p className="u-eyebrow">Picked for you</p>
            <h2>Featured this week</h2>
          </div>
          <Link className="featured__link" to="/explore">
            See everything <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </header>

        <ProductGrid products={featured.data} skeletonCount={4} />
      </div>
    </section>
  );
}
