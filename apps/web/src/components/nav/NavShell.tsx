import { useCallback, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronsLeft,
  Compass,
  Info,
  LayoutGrid,
  LifeBuoy,
  Mail,
  Search,
  Settings,
  ShoppingBag,
  UserRound,
} from 'lucide-react';
import { useIsMobile } from '@estore/ui';
import { gsap, prefersReducedMotion, scrollToTarget } from '../../lib/gsap';
import { useUI } from '../../store/UIProvider';
import { useAuth } from '../../store/AuthProvider';
import { useCart } from '../../store/CartProvider';
import { navRect } from './navGeometry';
import { Wordmark } from '../common/Wordmark';

/**
 * The single navigation element for the whole storefront.
 *
 * It exists once in the DOM and physically morphs between two shapes:
 * a floating pill on the intro experience, and a rail (desktop) or bottom dock
 * (mobile) once the visitor enters the store. The transformation is the moment
 * the site changes from a story into a shop, so it is animated rather than
 * swapped.
 */
export function NavShell() {
  const shellRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const pillRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<'pill' | 'sidebar' | null>(null);
  const timelineRef = useRef<gsap.core.Timeline | gsap.core.Tween | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const isMobile = useIsMobile();
  const { navMode, sidebarCollapsed, toggleSidebar, setSidebarCollapsed, openAccount, openSettings } =
    useUI();
  const { user } = useAuth();
  const { cart } = useCart();

  const isLanding = location.pathname === '/';

  /** Applies the resting geometry for a mode without any animation. */
  /** Snaps the shell and both content sets to a mode with no animation. */
  const applyMode = useCallback(
    (mode: 'pill' | 'sidebar', collapsed: boolean) => {
      const shell = shellRef.current;
      const pill = pillRef.current;
      const rail = railRef.current;
      if (!shell || !pill || !rail) return;

      gsap.set(shell, { ...navRect(mode, { collapsed }), autoAlpha: 1 });
      gsap.set(mode === 'pill' ? pill : rail, { autoAlpha: 1 });
      gsap.set(mode === 'pill' ? rail : pill, { autoAlpha: 0 });
    },
    [],
  );

  /**
   * One effect owns the shell's geometry, so nothing can leave the rail and the
   * page disagreeing about the current shape.
   *
   * Note the deliberate absence of `gsap.context().revert()` here: reverting
   * would roll the inline styles back to the *previous* mode on cleanup, which
   * under React StrictMode's double-invoke left the navigation stuck mid-morph.
   * The timeline is killed instead, and the resting geometry is always asserted
   * at the end.
   */
  useEffect(() => {
    const shell = shellRef.current;
    const pill = pillRef.current;
    const rail = railRef.current;
    if (!shell || !pill || !rail) return undefined;

    const previous = modeRef.current;
    const target = navRect(navMode, { collapsed: sidebarCollapsed });

    // First paint, an unchanged mode (collapse/expand, resize) or reduced
    // motion: place everything directly.
    if (previous === null || previous === navMode || prefersReducedMotion()) {
      const animateWidth = previous === navMode && !prefersReducedMotion();
      if (animateWidth) {
        timelineRef.current?.kill();
        timelineRef.current = gsap.to(shell, { ...target, duration: 0.42, ease: 'power3.inOut' });
      } else {
        applyMode(navMode, sidebarCollapsed);
      }
      modeRef.current = navMode;
      return undefined;
    }

    const outgoing = navMode === 'sidebar' ? pill : rail;
    const incoming = navMode === 'sidebar' ? rail : pill;

    timelineRef.current?.kill();
    const timeline = gsap.timeline({
      defaults: { ease: 'power3.inOut' },
      onComplete: () => {
        // Guarantee the resting state even if the tween was interrupted.
        gsap.set(shell, navRect(navMode, { collapsed: sidebarCollapsed }));
      },
    });
    timelineRef.current = timeline;

    timeline
      .to(outgoing, { autoAlpha: 0, duration: 0.22, ease: 'power2.in' })
      .to(
        outgoing.querySelectorAll('[data-nav-item]'),
        { y: navMode === 'sidebar' ? -8 : 8, duration: 0.2, stagger: 0.02, ease: 'power2.in' },
        0,
      )
      .to(shell, { ...target, duration: 0.78 }, 0.1)
      .fromTo(incoming, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3, ease: 'power2.out' }, 0.52)
      .fromTo(
        incoming.querySelectorAll('[data-nav-item]'),
        { y: navMode === 'sidebar' ? 12 : -10, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          stagger: 0.035,
          ease: 'power3.out',
          clearProps: 'transform',
        },
        0.56,
      );

    modeRef.current = navMode;

    return () => {
      // Jump to the end before killing, never revert. Reverting would roll the
      // shell back to the previous mode; killing mid-flight would strand it
      // half-morphed (which is what happened if you navigated, or switched
      // tabs, while the transformation was still running). Completing first
      // guarantees the shell is always in a valid resting state.
      if (timeline.progress() < 1) timeline.progress(1);
      timeline.kill();
      if (timelineRef.current === timeline) timelineRef.current = null;
    };
  }, [navMode, sidebarCollapsed, applyMode]);

  // Re-derive geometry when the viewport changes shape.
  useEffect(() => {
    const onResize = () => applyMode(modeRef.current ?? navMode, sidebarCollapsed);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyMode, navMode, sidebarCollapsed]);

  // A collapsed rail makes no sense on a bottom dock.
  useEffect(() => {
    if (isMobile && sidebarCollapsed) setSidebarCollapsed(false);
  }, [isMobile, sidebarCollapsed, setSidebarCollapsed]);

  const isExplore = location.pathname === '/explore';

  /**
   * Explore navigates to the store. Pressing it while already there collapses
   * the rail instead, giving the grid more room — the shortcut the brief asks
   * for, without ever leaving the route.
   */
  /**
   * Explore toggles between the two navigation states. Pressing it while
   * already in the store returns to the intro rather than reloading the page
   * the visitor is looking at. Collapsing the rail has its own control in the
   * footer, so nothing is lost by giving this one a single clear meaning.
   */
  const goToExplore = useCallback(() => {
    if (isExplore) {
      navigate('/');
      return;
    }
    navigate('/explore');
  }, [isExplore, navigate]);

  /**
   * About always lands on the first section of the intro. When it is already
   * the current route that means scrolling back to the top — a link to a route
   * you are on does nothing, which would make the control feel broken.
   */
  const goToExperience = useCallback(() => {
    if (isLanding) {
      scrollToTarget(0, { duration: 0.9 });
      return;
    }
    navigate('/');
  }, [isLanding, navigate]);

  const accountAction = useCallback(() => {
    if (user) openAccount();
    else navigate('/auth', { state: { from: location.pathname } });
  }, [user, openAccount, navigate, location.pathname]);

  const itemCount = cart.totals.item_count;

  return (
    <header
      className="nav-shell"
      ref={shellRef}
      data-mode={navMode}
      data-collapsed={navMode === 'sidebar' && sidebarCollapsed ? 'true' : undefined}
      aria-label="Primary"
    >
      <Link
        to="/"
        className="nav-shell__logo"
        ref={logoRef}
        data-mode={navMode}
        aria-label="techPlus — back to the start"
        onClick={(event) => {
          // Same route: React Router would treat this as a no-op, so take the
          // visitor to the beginning of the intro explicitly.
          if (isLanding) {
            event.preventDefault();
            scrollToTarget(0, { duration: 0.9 });
          }
        }}
      >
        {/* A collapsed rail is 76px wide; the full wordmark cannot fit, so the
            mark stands alone rather than being clipped mid-word. */}
        <Wordmark compact={navMode === 'sidebar' && sidebarCollapsed} />
      </Link>

      {/* ---------------------------------------------------------- pill */}
      <div className="nav-pill" ref={pillRef} aria-hidden={navMode !== 'pill'}>
        <nav className="nav-pill__items">
          <button
            type="button"
            className="nav-pill__link nav-pill__link--strong"
            data-nav-item
            onClick={() => navigate('/explore')}
          >
            Start shopping
          </button>
          <Link className="nav-pill__link" data-nav-item to="/faq">
            FAQ
          </Link>
          <Link className="nav-pill__link" data-nav-item to="/contact">
            Contact
          </Link>
          <button
            type="button"
            className="nav-pill__cta"
            data-nav-item
            onClick={accountAction}
          >
            {user ? 'Account' : 'Sign In'}
          </button>
        </nav>
      </div>

      {/* ---------------------------------------------------------- rail */}
      <div className="nav-rail" ref={railRef} aria-hidden={navMode !== 'sidebar'}>
        <nav className="nav-rail__items" aria-label="Store">
          <RailItem
            icon={<UserRound size={18} />}
            label="Account"
            onClick={accountAction}
            collapsed={sidebarCollapsed}
          />
          <RailItem
            icon={<Info size={18} />}
            label="About"
            onClick={goToExperience}
            active={isLanding}
            collapsed={sidebarCollapsed}
          />
          <RailItem
            icon={<Search size={18} />}
            label="Search"
            to="/search"
            active={location.pathname === '/search'}
            collapsed={sidebarCollapsed}
          />
          <RailItem
            icon={<Compass size={18} />}
            label="Explore"
            onClick={goToExplore}
            active={isExplore}
            collapsed={sidebarCollapsed}
          />
          <RailItem
            icon={<ShoppingBag size={18} />}
            label="Cart"
            to="/cart"
            active={location.pathname === '/cart'}
            badge={itemCount > 0 ? itemCount : undefined}
            collapsed={sidebarCollapsed}
          />
          <RailItem
            icon={<Settings size={18} />}
            label="Settings"
            onClick={openSettings}
            collapsed={sidebarCollapsed}
          />
        </nav>

        <div className="nav-rail__footer">
          <RailItem
            icon={<LayoutGrid size={18} />}
            label="Orders"
            to="/orders"
            active={location.pathname.startsWith('/orders')}
            collapsed={sidebarCollapsed}
            subtle
          />
          <RailItem
            icon={<LifeBuoy size={18} />}
            label="FAQ"
            to="/faq"
            active={location.pathname === '/faq'}
            collapsed={sidebarCollapsed}
            subtle
          />
          <RailItem
            icon={<Mail size={18} />}
            label="Contact"
            to="/contact"
            active={location.pathname === '/contact'}
            collapsed={sidebarCollapsed}
            subtle
          />
          <button
            type="button"
            className="nav-rail__collapse"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            <ChevronsLeft size={16} style={{ transform: sidebarCollapsed ? 'rotate(180deg)' : 'none' }} />
            {!sidebarCollapsed ? <span>Collapse</span> : null}
          </button>
        </div>
      </div>
    </header>
  );
}

interface RailItemProps {
  icon: React.ReactNode;
  label: string;
  to?: string;
  onClick?: () => void;
  active?: boolean;
  badge?: number;
  collapsed: boolean;
  subtle?: boolean;
}

function RailItem({ icon, label, to, onClick, active, badge, collapsed, subtle }: RailItemProps) {
  const className = ['nav-rail__item', subtle ? 'nav-rail__item--subtle' : ''].filter(Boolean).join(' ');
  const content = (
    <>
      <span className="nav-rail__icon">
        {icon}
        {badge ? <span className="nav-rail__badge">{badge > 9 ? '9+' : badge}</span> : null}
      </span>
      <span className="nav-rail__label">{label}</span>
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className={className}
        data-nav-item
        data-active={active ? 'true' : undefined}
        title={collapsed ? label : undefined}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={className}
      data-nav-item
      data-active={active ? 'true' : undefined}
      onClick={onClick}
      title={collapsed ? label : undefined}
    >
      {content}
    </button>
  );
}
