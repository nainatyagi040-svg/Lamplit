import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RevealOnScroll } from '@/components/effects/RevealOnScroll';
import { NotFoundPage } from '@/components/layout/NotFoundPage';
import {
  DASHBOARD_OVERVIEW_ID,
  LIBRARY_SECTION_ID,
  useScrollSection,
  WORKSPACE_SECTIONS,
  workspaceDestination,
  type WorkspaceSectionId,
} from '@/components/layout/ScrollSectionContext';
import { CommunityPage } from '@/features/community/CommunityPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { ExploreLibraryPage } from '@/features/library/ExploreLibraryPage';
import { MyBooksPage } from '@/features/library/MyBooksPage';
import { MyProgressPage } from '@/features/progress/MyProgressPage';
import { ReadingRoomsPage } from '@/features/rooms/ReadingRoomsPage';

const SCROLL_STORAGE_KEY = 'lamplit_workspace_scroll_y';

export function saveWorkspaceScrollPosition(): void {
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(SCROLL_STORAGE_KEY, String(window.scrollY));
  }
}

export function ScrollWorkspacePage({
  initialSection,
}: {
  initialSection?: WorkspaceSectionId;
}) {
  const location = useLocation();
  const { setActiveSection } = useScrollSection();
  const hashId = location.hash.slice(1);
  const section = WORKSPACE_SECTIONS.find(({ id }) => id === hashId);
  const isDashboardOverview = hashId === DASHBOARD_OVERVIEW_ID;
  const unknownHash = Boolean(hashId && !section && !isDashboardOverview);
  const activeTarget = section?.id ?? initialSection ?? 'dashboard';
  const scrollTarget = isDashboardOverview ? DASHBOARD_OVERVIEW_ID : activeTarget;

  useLayoutEffect(() => {
    if (unknownHash) {
      if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    const savedY = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    window.sessionStorage.removeItem(SCROLL_STORAGE_KEY);
    setActiveSection(activeTarget);

    if (savedY && !hashId && !initialSection) {
      window.scrollTo({ top: Number(savedY), behavior: 'instant' });
    } else {
      document.getElementById(scrollTarget)?.scrollIntoView?.({ behavior: 'instant', block: 'start' });
    }
  }, [activeTarget, hashId, initialSection, location.key, scrollTarget, setActiveSection, unknownHash]);

  useEffect(() => {
    if (unknownHash) return;

    const updateActiveSection = () => {
      let active: WorkspaceSectionId = 'dashboard';
      for (const { id } of WORKSPACE_SECTIONS) {
        const element = document.getElementById(id);
        if (!element) continue;
        // The section's scroll margin accounts for the sticky navbar.
        const scrollMargin = parseFloat(getComputedStyle(element).scrollMarginTop);
        if (element.getBoundingClientRect().top <= scrollMargin + 1) active = id;
      }

      setActiveSection(active);
      const hash = window.location.hash;
      if (active === 'dashboard' && hash === `#${DASHBOARD_OVERVIEW_ID}`) return;
      if (hash !== `#${active}`) {
        window.history.replaceState(window.history.state, '', workspaceDestination(active));
      }
    };

    window.addEventListener('scroll', updateActiveSection, { passive: true });
    return () => window.removeEventListener('scroll', updateActiveSection);
  }, [setActiveSection, unknownHash]);

  if (unknownHash) return <NotFoundPage />;

  return (
    <div className="space-y-12 py-4 sm:space-y-16 md:py-8">
      <section
        id="dashboard"
        data-section="dashboard"
        className="scroll-mt-24 bg-transparent py-4"
      >
        <RevealOnScroll>
          <DashboardPage />
        </RevealOnScroll>
      </section>

      <section
        id={LIBRARY_SECTION_ID}
        data-section={LIBRARY_SECTION_ID}
        className="scroll-mt-24 bg-transparent py-4 border-t border-oat/50"
      >
        <RevealOnScroll>
          <ExploreLibraryPage />
        </RevealOnScroll>
      </section>

      <section
        id="rooms"
        data-section="rooms"
        className="scroll-mt-24 bg-transparent py-4 border-t border-oat/50"
      >
        <RevealOnScroll>
          <ReadingRoomsPage />
        </RevealOnScroll>
      </section>

      <section
        id="community"
        data-section="community"
        className="scroll-mt-24 bg-transparent py-4 border-t border-oat/50"
      >
        <RevealOnScroll>
          <CommunityPage />
        </RevealOnScroll>
      </section>

      <section
        id="my-books"
        data-section="my-books"
        className="scroll-mt-24 bg-transparent py-4 border-t border-oat/50"
      >
        <RevealOnScroll>
          <MyBooksPage />
        </RevealOnScroll>
      </section>

      <section
        id="progress"
        data-section="progress"
        className="scroll-mt-24 bg-transparent py-4 border-t border-oat/50"
      >
        <RevealOnScroll>
          <MyProgressPage />
        </RevealOnScroll>
      </section>
    </div>
  );
}
