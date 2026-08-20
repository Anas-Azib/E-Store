import { useCallback, useEffect, useRef, type RefObject } from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap, prefersReducedMotion } from '../lib/gsap';

export interface ScrollHandoffOptions {
  /** The element that fades out as the handoff plays. */
  scope: RefObject<HTMLElement | null>;
  /** Route to hand off to once the boundary is crossed. */
  to: string;
  enabled?: boolean;
  /**
   * How far into the viewport the boundary must come, as a fraction of the
   * viewport height. 0.25 means "a quarter of the way up from the bottom".
   */
  threshold?: number;
}

/**
 * Hands the visitor from one route to another at the end of a scroll sequence.
 *
 * This is what lets the intro flow into the store without a button. It is
 * deliberately a *navigation* concern: React Router decides where the app is,
 * and GSAP only decides how the change looks. Keeping the two apart is what
 * stops an animation callback and a state update from driving each other.
 *
 * It reads scroll position directly rather than going through ScrollTrigger.
 * ScrollTrigger tracks whether a trigger has been "entered", which survives
 * re-creation and hot reloads — so a boundary the page was already past would
 * never fire again. Plain geometry has no hidden state: the boundary is crossed
 * or it is not, every time.
 *
 * The listener is passive and never calls `preventDefault`, so normal scrolling
 * — wheel, trackpad, touch, keyboard, scrollbar — is untouched.
 */
export function useScrollHandoff({
  scope,
  to,
  enabled = true,
  threshold = 0.25,
}: ScrollHandoffOptions): () => void {
  const navigate = useNavigate();
  const fired = useRef(false);
  const armedAt = useRef(0);

  useEffect(() => {
    fired.current = false;
    // Outlasts the route's own scroll-to-top and the first layout settle, both
    // of which move the page without the visitor touching anything.
    armedAt.current = Date.now() + 600;
  }, [to]);

  const FADE_MS = 450;

  const handoff = useCallback(() => {
    if (fired.current) return;
    fired.current = true;

    const element = scope.current;
    if (!element || prefersReducedMotion()) {
      navigate(to);
      return;
    }

    // The navigation is scheduled independently of the tween rather than hung
    // off its `onComplete`. GSAP is driven by requestAnimationFrame, which the
    // browser pauses for a hidden page and can throttle under load — so a
    // completion callback is not a guarantee. If the animation never finishes,
    // the visitor would be left on a page they had already scrolled out of.
    //
    // This is the separation the design calls for: the router decides *where*
    // the app goes, GSAP only decides how leaving looks.
    gsap.to(element, { opacity: 0, y: -48, duration: FADE_MS / 1000, ease: 'power2.in' });
    window.setTimeout(() => {
      // The intro is invisible by now, so resetting the scroll here cannot be
      // seen — and the next route mounts already at its top rather than
      // inheriting this page's offset.
      window.scrollTo({ top: 0, behavior: 'auto' });
      navigate(to);
    }, FADE_MS);
  }, [navigate, to, scope]);

  useEffect(() => {
    if (!enabled) return undefined;

    let lastY = window.scrollY;

    // Evaluated straight from the scroll event. Browsers already coalesce these
    // to roughly one per frame, and this reads a single element's rect, so the
    // usual requestAnimationFrame throttle buys nothing — and would stop the
    // handoff working whenever the page is not being painted.
    const onScroll = () => {
      const sentinel = scope.current?.querySelector('[data-scroll-handoff]');
      if (!sentinel) return;

      const y = window.scrollY;
      const movingDown = y > lastY;
      lastY = y;

      const crossed =
        sentinel.getBoundingClientRect().top <= window.innerHeight * (1 - threshold);

      // Reaching the end of the document always hands off, whatever the
      // sentinel's geometry says. A pinned section whose spacer is mis-measured
      // — after a resize, a late font, a hidden tab — can push the boundary
      // outside the scrollable range, and without this the visitor would be
      // stranded at the bottom of the intro with nowhere left to scroll.
      const atDocumentEnd =
        window.innerHeight + y >= document.documentElement.scrollHeight - 2;

      // Above the boundary the handoff re-arms itself, so returning to the top
      // via the logo or About leaves the intro able to flow onward again.
      if (!crossed && !atDocumentEnd) {
        fired.current = false;
        return;
      }

      if (!movingDown) return;
      if (Date.now() < armedAt.current) return;
      handoff();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [enabled, handoff, scope, threshold]);

  return handoff;
}
