import { useRef } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Button } from '@estore/ui';
import { DELIVERY_FEE_SAR } from '@estore/types';
import { gsap, prefersReducedMotion, scrollToTarget } from '../../lib/gsap';
import { useGsapContext } from '@estore/ui';
import { ProcessScroller } from './ProcessScroller';

/**
 * The opening act. Before the storefront appears, the page explains what
 * techPlus does: you choose a part, we price it well, you buy, we deliver.
 * It is deliberately not a product grid — the grid comes after.
 */
export function Experience({ onEnterStore }: { onEnterStore: () => void }) {
  const rootRef = useRef<HTMLElement>(null);

  useGsapContext(() => {
    if (prefersReducedMotion()) {
      gsap.set('[data-hero-reveal]', { opacity: 1, y: 0 });
      return;
    }

    const intro = gsap.timeline({ defaults: { ease: 'power4.out' } });

    intro
      .from('[data-hero-eyebrow]', { opacity: 0, y: 14, duration: 0.7 })
      .from(
        '[data-hero-line]',
        { yPercent: 118, duration: 1.05, stagger: 0.09, ease: 'expo.out' },
        '-=0.45',
      )
      .from('[data-hero-lede]', { opacity: 0, y: 18, duration: 0.8 }, '-=0.7')
      .from('[data-hero-actions] > *', { opacity: 0, y: 16, duration: 0.6, stagger: 0.08 }, '-=0.55')
      .from('[data-hero-meta] > *', { opacity: 0, y: 12, duration: 0.6, stagger: 0.06 }, '-=0.5')
      .from('[data-hero-cue]', { opacity: 0, duration: 0.6 }, '-=0.3');

    // Slow parallax on the backdrop as the hero scrolls away.
    gsap.to('[data-hero-grid]', {
      yPercent: 18,
      ease: 'none',
      scrollTrigger: { trigger: '[data-hero]', start: 'top top', end: 'bottom top', scrub: true },
    });

    gsap.to('[data-hero-content]', {
      opacity: 0,
      y: -60,
      ease: 'none',
      scrollTrigger: { trigger: '[data-hero]', start: 'center top', end: 'bottom top', scrub: true },
    });

    gsap.to('[data-hero-cue]', {
      opacity: 0,
      duration: 0.3,
      scrollTrigger: { trigger: '[data-hero]', start: 'top+=120 top', toggleActions: 'play none none reverse' },
    });
  }, rootRef, []);

  return (
    <section className="experience" ref={rootRef} aria-label="What techPlus does">
      <div className="hero" data-hero>
        <div className="hero__grid" data-hero-grid aria-hidden="true" />
        <div className="hero__glow" aria-hidden="true" />

        <div className="hero__content" data-hero-content>
          <p className="hero__eyebrow" data-hero-eyebrow>
            Hardware &amp; digital goods
          </p>

          <h1 className="hero__title">
            <span className="hero__line">
              <span data-hero-line>Parts that perform.</span>
            </span>
            <span className="hero__line">
              <span data-hero-line>Codes that arrive.</span>
            </span>
          </h1>

          <p className="hero__lede" data-hero-lede>
            techPlus stocks the components a build actually needs — and the software, game and
            gift-card keys that land in your account the moment your order is paid.
          </p>

          <div className="hero__actions" data-hero-actions>
            <Button size="lg" variant="primary" onClick={onEnterStore} rightIcon={<ArrowRight size={17} />}>
              Start shopping
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => scrollToTarget('#how-it-works', { offset: 0 })}
            >
              How it works
            </Button>
          </div>

          <dl className="hero__meta" data-hero-meta>
            <div>
              <dt>Delivery</dt>
              <dd>Flat {DELIVERY_FEE_SAR} SAR on hardware</dd>
            </div>
            <div>
              <dt>Digital</dt>
              <dd>Free — no delivery fee</dd>
            </div>
            <div>
              <dt>Stock</dt>
              <dd>Checked server-side at checkout</dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          className="hero__cue"
          data-hero-cue
          onClick={() => scrollToTarget('#how-it-works')}
        >
          <span>Scroll</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      </div>

      <ProcessScroller />

      {/* The story ends with a door, not a scroll. */}
      <section className="enter" aria-label="Enter the store">
        <div className="enter__inner">
          <p className="u-eyebrow">Ready when you are</p>
          <h2 className="enter__title">Everything above, in one catalogue.</h2>
          <p className="enter__lede">
            Sixty-seven products across thirteen categories — silicon you can hold and codes that
            land in your account. Live stock on every card.
          </p>
          {/*
            An instruction, not a control. The store is reached by continuing to
            scroll, so this reads as a button but deliberately does nothing —
            anyone who would rather click has the Start shopping button in the
            hero and Explore in the rail.
          */}
          <p className="enter__cue">
            Scroll down to explore the store
            <ChevronDown size={18} aria-hidden="true" />
          </p>
        </div>
      </section>
    </section>
  );
}
