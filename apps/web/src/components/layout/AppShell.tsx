import { useState } from 'react';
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
  type WorkspaceSectionId,
} from '@/components/layout/ScrollSectionContext';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/AuthContext';
import { cn, getInitials } from '@/lib/utils';

const WORKSPACE_PATHS = new Set([
  '/',
  '/dashboard',
  '/library',
  '/rooms',
  '/community',
  '/my-books',
  '/progress',
]);

export function AppShell() {
  const { profile, signOut, isDark, toggleDark } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { activeSection, scrollToSection } = useScrollSection();

  const isWorkspaceRoute = WORKSPACE_PATHS.has(location.pathname);
  const isDashboardRoute = location.pathname === '/' || location.pathname === '/dashboard';
  const isDistractionFreeFocusRoute =
    location.pathname.includes('/read') ||
    (location.pathname.startsWith('/rooms/') && location.pathname !== '/rooms');

  const handleNavClick = (sectionId: WorkspaceSectionId, e: React.MouseEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    if (isWorkspaceRoute) {
      scrollToSection(sectionId);
    } else {
      navigate(`/#${sectionId}`);
    }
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
      <header className="sticky top-0 z-40 border-b border-[color:var(--surface-border)] bg-[var(--navbar-glass)] backdrop-blur-md transition-colors duration-300">
        <div className="max-w-6xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            to="/#dashboard"
            onClick={(e) => handleNavClick('dashboard', e)}
            className="flex items-center gap-2.5 shrink-0"
          >
            <BookOpen className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <span className="font-serif text-lg font-semibold leading-none block">Lamplit</span>
              <span className="text-[11px] text-muted-foreground hidden sm:block">
                Read. Connect. Grow.
              </span>
            </div>
          </Link>

          {/* Desktop Section Navigation */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:flex items-center gap-1"
          >
            {WORKSPACE_SECTIONS.map((item) => {
              const isActive = isWorkspaceRoute && activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => handleNavClick(item.id, e)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-secondary-foreground'
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Desktop Utility Actions */}
          <div className="hidden md:flex items-center gap-2">
            {profile?.role === 'admin' && (
              <Button asChild variant="outline" size="sm" onClick={handleOpenFocusRoute}>
                <Link to="/admin">
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  <span>Admin</span>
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
                <span className="hidden xl:inline">{profile?.displayName}</span>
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
          <div className="flex md:hidden items-center gap-1.5">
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
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        {/* Tablet/Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t bg-card px-4 py-3 space-y-2">
            <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5">
              {WORKSPACE_SECTIONS.map((item) => {
                const isActive = isWorkspaceRoute && activeSection === item.id;
                return (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    onClick={(e) => handleNavClick(item.id, e)}
                    className={cn(
                      'rounded-md px-3 py-2 text-sm font-medium',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-secondary'
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              <div className="flex gap-2">
                <Button asChild size="sm" variant="outline" onClick={handleOpenFocusRoute}>
                  <Link to="/settings">Profile & Settings</Link>
                </Button>
                {profile?.role === 'admin' && (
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
      </header>

      {/* Main Content (z-index 1 above CoffeePour z-index 0) */}
      <main className="relative z-[1] flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pb-16 pt-4">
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
