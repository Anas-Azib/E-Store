import { usePageMeta } from '../hooks/usePageMeta';
import { ExploreSection } from '../features/explore/ExploreSection';
import { FeaturedRow } from '../features/explore/FeaturedRow';
import { SiteFooter } from '../components/common/SiteFooter';

/**
 * The store. Reached from "Start shopping" on the landing experience or from
 * Explore in the rail — never by scrolling out of the intro.
 */
export function ExplorePage() {
  usePageMeta(
    'Explore — techPlus',
    'Browse every product: CPUs, GPUs, memory, storage and instantly delivered digital keys.',
  );

  return (
    <div>
      <FeaturedRow />
      <ExploreSection />
      <SiteFooter />
    </div>
  );
}
