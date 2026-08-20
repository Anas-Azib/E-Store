import { useRef } from 'react';
import { useGsapContext } from '@estore/ui';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { usePageMeta } from '../hooks/usePageMeta';
import { ExploreSection } from '../features/explore/ExploreSection';
import { FeaturedRow } from '../features/explore/FeaturedRow';
import { SiteFooter } from '../components/common/SiteFooter';

/**
 * The store. Reached from "Start shopping" on the landing experience or from
 * Explore in the rail — never by scrolling out of the intro.
 */
export function ExplorePage() {
  const rootRef = useRef<HTMLDivElement>(null);

  usePageMeta(
    'Explore — techPlus',
    'Browse every product: CPUs, GPUs, memory, storage and instantly delivered digital keys.',
  );

  // Picks up where the intro's fade-out left off.
  useGsapContext(
    () => {
      if (prefersReducedMotion()) return;
      gsap.from(rootRef.current, { opacity: 0, y: 24, duration: 0.5, ease: 'power3.out' });
    },
    rootRef,
    [],
  );

  return (
    <div ref={rootRef}>
      <FeaturedRow />
      <ExploreSection />
      <SiteFooter />
    </div>
  );
}
