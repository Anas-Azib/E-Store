import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Boxes,
  FolderTree,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelsTopLeft,
  Receipt,
  Settings,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { Avatar, Badge, IconButton, useGsapContext, useIsMobile } from '@estore/ui';
import gsap from 'gsap';
import { useAdminAuth } from '../store/AdminAuthProvider';
import { useAdminTheme } from '../store/AdminThemeProvider';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/products', label: 'Products', icon: Boxes },
  { to: '/categories', label: 'Categories', icon: FolderTree },
  { to: '/digital', label: 'Digital products', icon: PanelsTopLeft },
  { to: '/keys', label: 'Digital keys', icon: KeyRound },
  { to: '/orders', label: 'Orders', icon: Receipt },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/activity', label: 'Activity', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { admin, signOut } = useAdminAuth();
  const { theme, toggle } = useAdminTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  // Short cross-fade between screens keeps the dashboard feeling continuous.
  useGsapContext(
    () => {
      gsap.fromTo(
        '[data-admin-page]',
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.34, ease: 'power3.out', clearProps: 'transform' },
      );
    },
    mainRef,
    [location.pathname],
  );

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className="admin" data-menu-open={menuOpen ? 'true' : undefined}>
      <aside className="admin__sidebar" aria-label="Dashboard sections">
        <div className="admin__brand">
          <span className="admin__logo" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="26" height="26">
              <rect width="32" height="32" rx="8" fill="var(--surface-3)" />
              <rect x="5" y="5" width="9" height="9" rx="2" fill="var(--accent)" />
              <rect x="18" y="5" width="9" height="9" rx="2" fill="var(--text-subtle)" />
              <rect x="5" y="18" width="9" height="9" rx="2" fill="var(--text-subtle)" />
              <rect x="18" y="18" width="9" height="9" rx="2" fill="var(--accent)" />
            </svg>
          </span>
          <span>
            <strong>techPlus</strong>
            <small>Administration</small>
          </span>
          {isMobile ? (
            <IconButton label="Close menu" onClick={() => setMenuOpen(false)} className="admin__close">
              <X size={18} />
            </IconButton>
          ) : null}
        </div>

        <nav className="admin__nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end ?? false}
              className={({ isActive }) => `admin__nav-item ${isActive ? 'is-active' : ''}`}
            >
              <item.icon size={17} aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin__sidebar-foot">
          <div className="admin__user">
            <Avatar name={admin?.email ?? 'Admin'} size="sm" />
            <div className="u-grow">
              <p className="admin__user-email u-truncate">{admin?.email ?? '—'}</p>
              {admin ? (
                <Badge tone={admin.role === 'super_admin' ? 'accent' : 'neutral'}>
                  {admin.role === 'super_admin' ? 'Super admin' : 'Admin'}
                </Badge>
              ) : null}
            </div>
          </div>
          <button type="button" className="admin__signout" onClick={() => void handleSignOut()}>
            <LogOut size={15} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      {menuOpen ? (
        <button
          type="button"
          className="admin__scrim"
          aria-label="Close menu"
          onClick={() => setMenuOpen(false)}
        />
      ) : null}

      <div className="admin__body">
        <header className="admin__topbar">
          <IconButton label="Open menu" className="admin__menu-btn" onClick={() => setMenuOpen(true)}>
            <Menu size={19} />
          </IconButton>
          <span className="admin__crumb">
            {NAV.find((item) =>
              item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
            )?.label ?? 'Dashboard'}
          </span>
          <div className="u-grow" />
          <IconButton
            label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            bordered
            onClick={toggle}
          >
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </IconButton>
        </header>

        <main className="admin__main" ref={mainRef}>
          <div data-admin-page>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
