import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { RevealOnScroll } from '@/components/effects/RevealOnScroll';
import {
  useScrollSection,
  WORKSPACE_SECTIONS,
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
  const hasInitialized = useRef(false);

  // Restore saved scroll position when returning from a focus route (e.g. Reader / Room)
  // OR scroll to the requested route/hash section on initial load.
  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    const hashId = location.hash.replace('#', '') as WorkspaceSectionId;
    const validIds = new Set(WORKSPACE_SECTIONS.map((s) => s.id));
    const targetId = validIds.has(hashId) ? hashId : initialSection;

    if (targetId && targetId !== 'dashboard') {
      setActiveSection(targetId);
      const el = document.getElementById(targetId);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'auto', block: 'start' });
      }
      return;
    }

    const savedY = window.sessionStorage.getItem(SCROLL_STORAGE_KEY);
    if (savedY) {
      window.sessionStorage.removeItem(SCROLL_STORAGE_KEY);
      const y = Number(savedY);
      if (!Number.isNaN(y) && y > 0 && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: y, behavior: 'auto' });
      }
    }
  }, [initialSection, location.hash, setActiveSection]);

  // Observe visible sections to highlight sticky top nav & keep URL hash in sync
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = WORKSPACE_SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visible.length > 0) {
          const id = visible[0].target.id as WorkspaceSectionId;
          setActiveSection(id);
          if (typeof window !== 'undefined' && window.location.hash !== `#${id}`) {
            window.history.replaceState(null, '', `/#${id}`);
          }
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [setActiveSection]);

  return (
    <div className="space-y-16 py-4 md:py-8">
      <section
        id="dashboard"
        data-section="dashboard"
        className="scroll-mt-24 rounded-2xl bg-cream/95 dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <DashboardPage />
        </RevealOnScroll>
      </section>

      <section
        id="library"
        data-section="library"
        className="scroll-mt-24 rounded-2xl bg-latte dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <ExploreLibraryPage />
        </RevealOnScroll>
      </section>

      <section
        id="rooms"
        data-section="rooms"
        className="scroll-mt-24 rounded-2xl bg-cream/95 dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <ReadingRoomsPage />
        </RevealOnScroll>
      </section>

      <section
        id="community"
        data-section="community"
        className="scroll-mt-24 rounded-2xl bg-latte dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <CommunityPage />
        </RevealOnScroll>
      </section>

      <section
        id="my-books"
        data-section="my-books"
        className="scroll-mt-24 rounded-2xl bg-cream/95 dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <MyBooksPage />
        </RevealOnScroll>
      </section>

      <section
        id="progress"
        data-section="progress"
        className="scroll-mt-24 rounded-2xl bg-latte dark:bg-card p-6 md:p-8 border shadow-espresso"
      >
        <RevealOnScroll>
          <MyProgressPage />
        </RevealOnScroll>
      </section>
    </div>
  );
}
