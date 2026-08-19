import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

export type NavMode = 'pill' | 'sidebar';

interface UIContextValue {
  /**
   * Which shape the navigation has. Derived purely from the route: the landing
   * experience gets the floating pill, every store screen gets the rail.
   *
   * This used to be scroll-driven, which meant scrolling across the boundary
   * could leave the rail and the page disagreeing about the current mode.
   * Deriving it from the route makes the two impossible to desynchronise.
   */
  navMode: NavMode;
  /** True on every screen except the landing experience. */
  enteredStore: boolean;
  isLanding: boolean;

  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (value: boolean) => void;

  accountOpen: boolean;
  openAccount: () => void;
  closeAccount: () => void;

  settingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;

  chatOpen: boolean;
  toggleChat: () => void;
  closeChat: () => void;
}

const UIContext = createContext<UIContextValue | null>(null);

export function UIProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const isLanding = location.pathname === '/';

  const value = useMemo<UIContextValue>(
    () => ({
      navMode: isLanding ? 'pill' : 'sidebar',
      enteredStore: !isLanding,
      isLanding,
      sidebarCollapsed,
      setSidebarCollapsed,
      toggleSidebar: () => setSidebarCollapsed((current) => !current),
      accountOpen,
      openAccount: () => setAccountOpen(true),
      closeAccount: () => setAccountOpen(false),
      settingsOpen,
      openSettings: () => setSettingsOpen(true),
      closeSettings: () => setSettingsOpen(false),
      chatOpen,
      toggleChat: () => setChatOpen((current) => !current),
      closeChat: () => setChatOpen(false),
    }),
    [isLanding, sidebarCollapsed, accountOpen, settingsOpen, chatOpen],
  );

  return <UIContext.Provider value={value}>{children}</UIContext.Provider>;
}

export function useUI(): UIContextValue {
  const context = useContext(UIContext);
  if (!context) throw new Error('useUI must be used inside a <UIProvider>');
  return context;
}
