import { useRef } from 'react';
import { CreditCard, PackageCheck, Search, Tags } from 'lucide-react';
import { useGsapContext } from '@estore/ui';
import { gsap, prefersReducedMotion } from '../../lib/gsap';

interface Step {
  id: string;
  index: string;
  title: string;
  body: string;
  detail: string;
  icon: React.ReactNode;
}

const STEPS: Step[] = [
  {
    id: 'choose',
    index: '01',
    title: 'You choose the part',
    body: 'Filter by category, brand, price or availability until exactly one thing is left on the screen. Physical or digital, the path is the same.',
    detail: 'Thirteen categories · Live stock state on every card',
    icon: <Search size={20} aria-hidden="true" />,
  },
  {
    id: 'price',
    index: '02',
    title: 'We price it properly',
    body: 'One price, shown in full, with the delivery fee stated before you commit. No surprise line items appear at the last step.',
    detail: 'Totals are recalculated on our server, never in your browser',
    icon: <Tags size={20} aria-hidden="true" />,
  },
  {
    id: 'buy',
    index: '03',
    title: 'You buy in seconds',
    body: 'Card or cash on delivery. Stock is re-checked the instant you confirm, so nothing can be oversold between the cart and the order.',
    detail: 'Address saved once · Reusable at every future checkout',
    icon: <CreditCard size={20} aria-hidden="true" />,
  },
  {
    id: 'deliver',
    index: '04',
    title: 'We deliver',
    body: 'Hardware is packed and dispatched with a status you can follow. Digital codes are reserved for you immediately and revealed on your order page once payment is confirmed.',
    detail: 'One code, one buyer — never shown to anyone else',
    icon: <PackageCheck size={20} aria-hidden="true" />,
  },
];

/**
 * A pinned, scrub-driven narrative. Each step takes the stage as the visitor
 * scrolls, with a progress rail tracking how far through the story they are.
 */
export function ProcessScroller() {
  const rootRef = useRef<HTMLDivElement>(null);

  useGsapContext(() => {
    const cards = gsap.utils.toArray<HTMLElement>('[data-step-card]');
    const media = gsap.utils.toArray<HTMLElement>('[data-step-media]');
    if (cards.length === 0) return;

    if (prefersReducedMotion()) {
      gsap.set(cards, { opacity: 1, y: 0 });
      gsap.set(media, { opacity: 1 });
      return;
    }

    gsap.set(cards.slice(1), { opacity: 0, y: 46 });
    gsap.set(media.slice(1), { opacity: 0, scale: 0.96 });

    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '[data-process]',
        start: 'top top',
        end: () => `+=${cards.length * 90}%`,
        pin: true,
        scrub: 0.8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      },
    });

    cards.forEach((card, index) => {
      if (index === 0) return;
      const previous = cards[index - 1]!;
      const previousMedia = media[index - 1];
      const currentMedia = media[index];

      timeline
        .to(previous, { opacity: 0, y: -46, duration: 0.6 }, index - 0.5)
        .to(card, { opacity: 1, y: 0, duration: 0.6 }, index - 0.2);

      if (previousMedia) timeline.to(previousMedia, { opacity: 0, scale: 1.02, duration: 0.5 }, index - 0.5);
      if (currentMedia) timeline.to(currentMedia, { opacity: 1, scale: 1, duration: 0.6 }, index - 0.25);

      timeline.to(
        '[data-process-progress]',
        { scaleY: (index + 1) / cards.length, duration: 0.6 },
        index - 0.4,
      );
    });

    gsap.set('[data-process-progress]', { scaleY: 1 / cards.length, transformOrigin: 'top' });
  }, rootRef, []);

  return (
    <div className="process" id="how-it-works" ref={rootRef}>
      <div className="process__stage" data-process>
        <div className="process__inner">
          <div className="process__left">
            <p className="u-eyebrow">How it works</p>
            <div className="process__rail" aria-hidden="true">
              <span className="process__rail-fill" data-process-progress />
            </div>

            <div className="process__cards">
              {STEPS.map((step) => (
                <article className="process__card" data-step-card key={step.id}>
                  <span className="process__index">{step.index}</span>
                  <h2 className="process__title">{step.title}</h2>
                  <p className="process__body">{step.body}</p>
                  <p className="process__detail">{step.detail}</p>
                </article>
              ))}
            </div>
          </div>

          <div className="process__right" aria-hidden="true">
            {STEPS.map((step) => (
              <div className="process__media" data-step-media key={step.id}>
                <div className="process__media-head">
                  <span className="process__media-icon">{step.icon}</span>
                  <span className="process__media-label">{step.index} · {step.title}</span>
                </div>
                <ProcessVisual id={step.id} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Static, accessible version of the same content for assistive tech. */}
      <ol className="u-sr-only">
        {STEPS.map((step) => (
          <li key={step.id}>
            {step.title}. {step.body}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Schematic panels — each one shows what the step actually does. */
function ProcessVisual({ id }: { id: string }) {
  if (id === 'choose') {
    return (
      <div className="visual visual--choose">
        {['CPU', 'GPU', 'RAM', 'Storage', 'Keys', 'Gift Cards'].map((label, index) => (
          <span className="visual__chip" data-active={index === 1 ? 'true' : undefined} key={label}>
            {label}
          </span>
        ))}
        <div className="visual__result">
          <span className="visual__result-line" style={{ width: '68%' }} />
          <span className="visual__result-line" style={{ width: '42%' }} />
          <span className="visual__result-price">SAR 4,299.00</span>
        </div>
      </div>
    );
  }

  if (id === 'price') {
    return (
      <div className="visual visual--price">
        <div className="visual__row">
          <span>Subtotal</span>
          <span>SAR 4,299.00</span>
        </div>
        <div className="visual__row">
          <span>Delivery</span>
          <span>SAR 10.00</span>
        </div>
        <div className="visual__row visual__row--total">
          <span>Total</span>
          <span>SAR 4,309.00</span>
        </div>
        <p className="visual__foot">Calculated server-side before the order is created.</p>
      </div>
    );
  }

  if (id === 'buy') {
    return (
      <div className="visual visual--buy">
        <div className="visual__method" data-active="true">
          Card
        </div>
        <div className="visual__method">Cash on delivery</div>
        <div className="visual__stock">
          <span className="visual__dot" />
          Stock re-checked · 9 available
        </div>
      </div>
    );
  }

  return (
    <div className="visual visual--deliver">
      <div className="visual__track">
        <span data-done="true">Confirmed</span>
        <span data-done="true">Processing</span>
        <span>Shipped</span>
        <span>Delivered</span>
      </div>
      <div className="visual__code">
        <span className="visual__code-label">Your code</span>
        <span className="visual__code-value">DEMO-••••-••••-TEST</span>
      </div>
    </div>
  );
}
