import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { usePageMeta } from '../hooks/usePageMeta';
import { useScrollHandoff } from '../hooks/useScrollHandoff';
import { Experience } from '../features/experience/Experience';

/**
 * The intro — a one-way cinematic entrance to the store.
 *
 * Scrolling to the end hands over to `/explore`; from there the store is a
 * separate route, so no amount of scrolling can bring the intro back. Returning
 * is always a deliberate act: the logo, About, or the Explore control.
 *
 * There is no footer here on purpose. The handoff fires before the bottom of
 * the document, so anything below the final section would be unreachable.
 */
export function LandingPage() {
  const rootRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  usePageMeta(
    'techPlus — PC hardware and digital keys',
    'Choose the part, get the best price, buy it, and we deliver. Hardware to your door, digital codes to your account.',
  );

  useScrollHandoff({ scope: rootRef, to: '/explore' });

  return (
    <div ref={rootRef} className="landing">
      <Experience onEnterStore={() => navigate('/explore')} />

      {/*
        The handoff boundary. It is a real, visible section rather than a hidden
        pixel: the visitor is told the store is next, so arriving there feels
        like the end of the story instead of the page being taken from them.
      */}
      <section className="handoff" data-scroll-handoff aria-hidden="true">
        <span className="handoff__cue">
          <span className="handoff__label">Entering the store</span>
          <ChevronDown size={18} />
        </span>
      </section>
    </div>
  );
}
