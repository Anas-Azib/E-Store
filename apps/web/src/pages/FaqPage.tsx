import { useMemo, useRef, useState } from 'react';
import { ChevronDown, HelpCircle, MessageCircle } from 'lucide-react';
import { Button, Card, LoadingBlock, useGsapContext } from '@estore/ui';
import { gsap, prefersReducedMotion } from '../lib/gsap';
import { useAsync } from '../hooks/useAsync';
import { usePageMeta } from '../hooks/usePageMeta';
import { supportService } from '../services';
import { FAQ_CATEGORY_LABELS, type FaqEntry } from '../data/faq';
import { PageHeader } from '../components/common/PageHeader';
import { useUI } from '../store/UIProvider';

export function FaqPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [filter, setFilter] = useState<FaqEntry['category'] | 'all'>('all');
  const { toggleChat } = useUI();

  const faq = useAsync(() => supportService.faq(), []);

  usePageMeta(
    'FAQ — techPlus',
    'Answers about delivery, payment, digital codes, returns and accounts.',
  );

  const entries: FaqEntry[] = faq.data ?? [];

  const categories = useMemo(() => {
    const found = new Set(entries.map((entry) => entry.category));
    return ['all' as const, ...[...found]];
  }, [entries]);

  const visible = useMemo(
    () => (filter === 'all' ? entries : entries.filter((entry) => entry.category === filter)),
    [entries, filter],
  );

  useGsapContext(
    () => {
      if (prefersReducedMotion() || visible.length === 0) return;
      gsap.from('[data-faq-item]', {
        opacity: 0,
        y: 14,
        duration: 0.45,
        stagger: 0.04,
        ease: 'power3.out',
        clearProps: 'transform',
      });
    },
    rootRef,
    [visible.length, filter],
  );

  return (
    <div className="page page--narrow" ref={rootRef}>
      <PageHeader
        eyebrow="Help"
        title="Frequently asked questions"
        lede="How delivery, payment and digital codes actually work at techPlus."
      />

      {faq.error ? (
        <p className="notice notice--warning">
          <HelpCircle size={16} className="notice__icon" aria-hidden="true" />
          <span>
            We could not reach the help service, so a short offline copy is shown below.{' '}
            <button type="button" className="link-inline" onClick={faq.reload}>
              Try again
            </button>
          </span>
        </p>
      ) : null}

      {faq.loading && entries.length === 0 ? (
        <LoadingBlock label="Loading answers…" />
      ) : (
        <>
          <div className="frail__chips" style={{ marginBottom: 'var(--space-6)' }}>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className="es-chip"
                data-active={filter === category ? 'true' : undefined}
                onClick={() => setFilter(category)}
              >
                {category === 'all' ? 'All topics' : FAQ_CATEGORY_LABELS[category]}
              </button>
            ))}
          </div>

          <ul className="faq">
            {visible.map((entry) => {
              const isOpen = open === entry.id;
              return (
                <li className="faq__item" key={entry.id} data-faq-item data-open={isOpen ? 'true' : undefined}>
                  <button
                    type="button"
                    className="faq__question"
                    aria-expanded={isOpen}
                    aria-controls={`faq-${entry.id}`}
                    onClick={() => setOpen(isOpen ? null : entry.id)}
                  >
                    <span>{entry.question}</span>
                    <ChevronDown size={17} aria-hidden="true" />
                  </button>
                  <div className="faq__answer" id={`faq-${entry.id}`} hidden={!isOpen}>
                    <p>{entry.answer}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <Card padded className="faq__cta">
        <h2 className="section-title">
          <MessageCircle size={16} aria-hidden="true" /> Still stuck?
        </h2>
        <p className="u-muted" style={{ fontSize: 'var(--text-sm)' }}>
          Ask the store assistant for a quick answer, or send the support team a message.
        </p>
        <div className="u-row" style={{ gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
          <Button variant="primary" onClick={toggleChat}>
            Ask the assistant
          </Button>
          <Button variant="outline" onClick={() => window.open('/contact', '_self')}>
            Contact support
          </Button>
        </div>
      </Card>
    </div>
  );
}
