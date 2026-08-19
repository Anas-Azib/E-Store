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

  // Reset scroll between routes and let ScrollTrigger re-measure.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const timer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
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
