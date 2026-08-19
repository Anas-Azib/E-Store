import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

// Registered once, at module load, before any component creates a tween.
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

gsap.defaults({ ease: 'power3.out', duration: 0.6 });

/** Honours the user's reduced-motion preference across every animation. */
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Smoothly scrolls the window to an element or offset. */
export function scrollToTarget(
  target: string | number | Element,
  options: { offset?: number; duration?: number } = {},
): void {
  if (prefersReducedMotion()) {
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior: 'auto' });
    } else {
      const element = typeof target === 'string' ? document.querySelector(target) : target;
      element?.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    return;
  }

  gsap.to(window, {
    duration: options.duration ?? 1,
    ease: 'power3.inOut',
    scrollTo: { y: target, offsetY: options.offset ?? 0, autoKill: true },
  });
}

export { gsap, ScrollTrigger };
