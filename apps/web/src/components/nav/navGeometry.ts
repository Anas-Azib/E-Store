export type NavMode = 'pill' | 'sidebar';

export interface NavRect {
  left: number;
  top: number;
  width: number;
  height: number;
  borderRadius: number;
}

export const MOBILE_BREAKPOINT = 860;

/**
 * The navigation's geometry is computed in pixels rather than expressed in CSS
 * classes, because GSAP has to interpolate between the two states. One function
 * owns every layout number so the morph and the resting state can never drift.
 */
export function navRect(mode: NavMode, options: { collapsed: boolean }): NavRect {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const isMobile = viewportWidth <= MOBILE_BREAKPOINT;

  if (mode === 'pill') {
    if (isMobile) {
      return { left: 12, top: 12, width: viewportWidth - 24, height: 58, borderRadius: 29 };
    }
    const width = Math.min(1120, viewportWidth - 48);
    return {
      left: Math.round((viewportWidth - width) / 2),
      top: 20,
      width,
      height: 64,
      borderRadius: 32,
    };
  }

  // Sidebar mode. On phones the rail docks to the bottom as an icon bar, which
  // is a native-feeling pattern rather than a squeezed desktop sidebar.
  if (isMobile) {
    const height = 66;
    return {
      left: 12,
      top: viewportHeight - height - 12,
      width: viewportWidth - 24,
      height,
      borderRadius: 24,
    };
  }

  return {
    left: 16,
    top: 16,
    width: options.collapsed ? 76 : 248,
    height: viewportHeight - 32,
    borderRadius: 22,
  };
}

export function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth <= MOBILE_BREAKPOINT;
}

/** Left padding the page content needs so it clears the navigation. */
export function contentInset(mode: NavMode, collapsed: boolean): number {
  if (isMobileViewport()) return 0;
  if (mode === 'pill') return 0;
  return (collapsed ? 76 : 248) + 32;
}
