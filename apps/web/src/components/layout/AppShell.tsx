import { useLayoutEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  LogOut,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  X,
} from 'lucide-react';
import { BackgroundAudioPlayer } from '@/components/audio/BackgroundAudioPlayer';
import { CoffeePour } from '@/components/effects/CoffeePour';
import { FooterQuote } from '@/components/layout/FooterQuote';
import { saveWorkspaceScrollPosition } from '@/components/layout/ScrollWorkspacePage';
import {
  useScrollSection,
  WORKSPACE_SECTIONS,
  workspaceDestination,
  type WorkspaceSectionId,
} from '@/components/layout/ScrollSectionContext';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import RandomLetterSwapNav from '@/components/ui/m-random-letter-swap-1';
import { useAuth } from '@/features/auth/AuthContext';
import { cn, getInitials } from '@/lib/utils';

const WORKSPACE_PATHS = new Set(['/', ...WORKSPACE_SECTIONS.map(({ path }) => path)]);

export function AppShell() {
  const { profile, signOut, isDark, toggleDark } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { activeSection } = useScrollSection();

  const isAdmin = profile?.role === 'admin';
  const isWorkspaceRoute = WORKSPACE_PATHS.has(location.pathname.toLowerCase().replace(/\/+$/, '') || '/');
  const isDashboardRoute = location.pathname === '/' || location.pathname === '/dashboard';
  const isDistractionFreeFocusRoute =
    location.pathname.includes('/read') ||
    (location.pathname.startsWith('/rooms/') && location.pathname !== '/rooms');

  useLayoutEffect(() => {
    if (!isWorkspaceRoute && window.scrollY !== 0) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [isWorkspaceRoute, location.key]);

  const handleNavClick = (sectionId: WorkspaceSectionId, e: React.MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    e.preventDefault();
    if (mobileMenuOpen && e.detail === 0) mainRef.current?.focus({ preventScroll: true });
    setMobileMenuOpen(false);
    navigate(workspaceDestination(sectionId));
  };

  const handleOpenFocusRoute = () => {
    if (isWorkspaceRoute) {
      saveWorkspaceScrollPosition();
    }
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  const navigationLinks = WORKSPACE_SECTIONS.map((item) => {
    const isActive = isWorkspaceRoute && activeSection === item.id;
    return {
      label: item.label,
      href: workspaceDestination(item.id),
      onClick: (event: React.MouseEvent<HTMLAnchorElement>) => handleNavClick(item.id, event),
      'aria-current': isActive ? 'page' as const : undefined,
      className: cn(
        'min-h-11 rounded-md px-3 py-2.5 text-sm font-semibold transition-colors lg:min-h-7 lg:rounded-full lg:px-2 lg:py-1 lg:text-xs xl:px-2.5 xl:text-sm',
        isActive
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:bg-secondary lg:hover:text-secondary-foreground'
      ),
    };
  });

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground relative lamplit-grain transition-colors duration-300">
      {/* Subtle top lamp glow in dark mode */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-80 z-0 hidden dark:block"
        style={{
          background:
            'radial-gradient(ellipse 65% 80% at 50% 0%, rgba(201, 149, 90, 0.07) 0%, transparent 75%)',
        }}
      />

      {/* Scroll-driven CoffeePour backdrop (z-index 0 behind all page content; kettle only on Dashboard) */}
      <CoffeePour
        simplified={isDistractionFreeFocusRoute}
        calmLiquidOnly={!isDashboardRoute}
        routeKey={location.pathname}
      />

      {/* Sticky Top Navbar */}
      <header
        className="sticky top-0 z-40 border-b border-[color:var(--surface-border)] bg-[var(--navbar-glass)] shadow-sm backdrop-blur-md transition-colors duration-300"
        onKeyDown={(event) => {
          if (event.key !== 'Escape' || !mobileMenuOpen) return;
          setMobileMenuOpen(false);
          menuButtonRef.current?.focus();
        }}
      >
        <a
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            setMobileMenuOpen(false);
            mainRef.current?.focus({ preventScroll: true });
          }}
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-10 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            to="/#dashboard"
            onClick={(e) => handleNavClick('dashboard', e)}
            className="flex items-center gap-2.5 shrink-0"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
              <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div>
              <span className="font-serif text-lg font-semibold leading-none block">Lamplit</span>
              <span className="text-[11px] text-muted-foreground hidden sm:block">
                Read. Connect. Grow.
              </span>
            </div>
          </Link>

          {/* Desktop Section Navigation */}
          <RandomLetterSwapNav
            aria-label="Main navigation"
            className="hidden min-w-0 flex-wrap items-center justify-center gap-0.5 lg:flex"
            links={navigationLinks}
          />

          {/* Desktop Utility Actions */}
          <div className="hidden shrink-0 items-center gap-1.5 lg:flex">
            {isAdmin && (
              <Button asChild variant="outline" size="icon" onClick={handleOpenFocusRoute}>
                <Link to="/admin" aria-label="Admin" title="Admin">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button asChild variant="ghost" size="sm" onClick={handleOpenFocusRoute}>
              <Link to="/settings" aria-label="Profile & Settings">
                <Avatar className="h-6 w-6">
                  <AvatarFallback className="text-[10px]">
                    {getInitials(profile?.displayName ?? 'Reader')}
                  </AvatarFallback>
                </Avatar>
                {!isAdmin && <span className="hidden max-w-24 truncate xl:inline">{profile?.displayName}</span>}
                <Settings className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="sr-only xl:not-sr-only">Sign out</span>
            </Button>
          </div>

          {/* Mobile Controls */}
          <div className="flex lg:hidden items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              ref={menuButtonRef}
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-controls="mobile-navigation"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Tablet/Mobile Drawer */}
        <div
          id="mobile-navigation"
          hidden={!mobileMenuOpen}
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t bg-card px-4 py-3 shadow-espresso lg:hidden"
        >
          {mobileMenuOpen && (
            <div className="mx-auto max-w-2xl space-y-3">
              <RandomLetterSwapNav
                aria-label="Mobile navigation"
                className="grid grid-cols-2 gap-1.5"
                links={navigationLinks}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline" onClick={handleOpenFocusRoute}>
                    <Link to="/settings">Profile & Settings</Link>
                  </Button>
                  {isAdmin && (
                    <Button asChild size="sm" variant="outline" onClick={handleOpenFocusRoute}>
                      <Link to="/admin">Admin</Link>
                    </Button>
                  )}
                </div>
                <Button type="button" size="sm" variant="outline" onClick={handleSignOut}>
                  Sign out
                </Button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Content (z-index 1 above CoffeePour z-index 0) */}
      <main id="main-content" ref={mainRef} tabIndex={-1} className="relative z-[1] flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pb-16 pt-4 focus-visible:ring-inset">
        <Outlet />
      </main>

      {/* Floating Ambient Music & Rain Ambience Control */}
      <BackgroundAudioPlayer />

      {/* Espresso Footer */}
      <footer className="relative z-[1] border-t border-[color:var(--surface-border)] bg-espresso dark:bg-[#1c1917] text-cream transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
            <div className="flex items-center gap-2 shrink-0">
              <BookOpen className="h-4 w-4 text-caramel" aria-hidden="true" />
              <span className="font-serif text-base font-semibold">Lamplit</span>
            </div>
            <FooterQuote />
          </div>
          <p className="text-oat shrink-0">
            Student Digital Library & Silent Together Reading Rooms
          </p>
        </div>
      </footer>
    </div>
  );
}
