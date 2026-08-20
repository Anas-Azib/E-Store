import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ScrollTrigger } from '../lib/gsap';
import { NavShell } from '../components/nav/NavShell';
import { AccountPopup } from '../components/popups/AccountPopup';
import { SettingsPopup } from '../components/popups/SettingsPopup';
import { CartAddedDialog } from '../components/popups/CartAddedDialog';
import { Chatbot } from '../components/chat/Chatbot';
import { useUI } from '../store/UIProvider';
import { contentInset } from '../components/nav/navGeometry';

/**
 * Wraps every route: the morphing navigation, the shared popups and the
 * assistant all live here so they survive navigation without remounting.
 */
export function RootLayout() {
  const location = useLocation();
  const { navMode, sidebarCollapsed } = useUI();

  /**
   * Every route starts at its own beginning.
   *
   * ScrollTrigger keeps a memory of scroll positions so that pinned layouts
   * survive a re-measure. Across a route change that memory belongs to a page
   * that no longer exists — arriving from the pinned intro, it would restore
   * the intro's offset and drop the visitor into the middle of the store. So
   * the memory is cleared rather than fought.
   *
   * An earlier version tried to detect whether the visitor had started
   * scrolling and skip the correction if so. That was wrong: reaching the store
   * by scrolling means the wheel is still turning as the new route mounts, so
   * the correction was skipped in exactly the case that needed it.
   */
  useEffect(() => {
    const toTop = () => window.scrollTo({ top: 0, behavior: 'auto' });

    ScrollTrigger.clearScrollMemory();
    toTop();

    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
      toTop();
    }, 140);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  const inset = contentInset(navMode, sidebarCollapsed);

  return (
    <div className="app-shell">
      <a className="u-skip-link" href="#main">
        Skip to content
      </a>

      <NavShell />

      <main
        className="app-main"
        id="main"
        style={{ ['--content-inset' as string]: `${inset}px` }}
      >
        <Outlet />
      </main>

      <AccountPopup />
      <SettingsPopup />
      <CartAddedDialog />
      <Chatbot />
    </div>
  );
}
