import { useRef, type DependencyList, type RefObject } from 'react';
import gsap from 'gsap';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

/**
 * Runs GSAP work inside a `gsap.context` scoped to `scope`, and reverts every
 * tween/ScrollTrigger created inside it on unmount or dependency change.
 * This is the only sanctioned way to create animations in this codebase —
 * it is what keeps the app free of animation memory leaks.
 */
export function useGsapContext(
  setup: (context: gsap.Context) => void | (() => void),
  scope: RefObject<HTMLElement | null>,
  deps: DependencyList = [],
): void {
  const setupRef = useRef(setup);
  setupRef.current = setup;

  useIsomorphicLayoutEffect(() => {
    if (!scope.current) return undefined;
    const ctx = gsap.context((self) => setupRef.current(self), scope);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/** Convenience wrapper for a one-off entrance animation. */
export function useEntrance(
  scope: RefObject<HTMLElement | null>,
  options: { selector?: string; y?: number; stagger?: number; delay?: number; duration?: number } = {},
  deps: DependencyList = [],
): void {
  useGsapContext(
    () => {
      const targets = options.selector ? gsap.utils.toArray(options.selector) : [scope.current];
      if (!targets.length) return;
      gsap.fromTo(
        targets,
        { opacity: 0, y: options.y ?? 18 },
        {
          opacity: 1,
          y: 0,
          duration: options.duration ?? 0.6,
          delay: options.delay ?? 0,
          stagger: options.stagger ?? 0.06,
          ease: 'power3.out',
          clearProps: 'transform',
        },
      );
    },
    scope,
    deps,
  );
}
