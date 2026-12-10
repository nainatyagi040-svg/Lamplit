import { createContext, useContext, useState } from 'react';

export type WorkspaceSectionId =
  | 'dashboard'
  | 'library'
  | 'rooms'
  | 'community'
  | 'my-books'
  | 'progress';

export const WORKSPACE_SECTIONS: Array<{
  id: WorkspaceSectionId;
  label: string;
  path: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard' },
  { id: 'library', label: 'Explore Library', path: '/library' },
  { id: 'rooms', label: 'Reading Rooms', path: '/rooms' },
  { id: 'community', label: 'Community', path: '/community' },
  { id: 'my-books', label: 'My Books', path: '/my-books' },
  { id: 'progress', label: 'My Progress', path: '/progress' },
];

interface ScrollSectionContextValue {
  activeSection: WorkspaceSectionId;
  setActiveSection: (id: WorkspaceSectionId) => void;
  scrollToSection: (id: WorkspaceSectionId) => void;
}

const ScrollSectionContext = createContext<ScrollSectionContextValue | undefined>(undefined);

export function ScrollSectionProvider({ children }: { children: React.ReactNode }) {
  const [activeSection, setActiveSection] = useState<WorkspaceSectionId>('dashboard');

  const scrollToSection = (id: WorkspaceSectionId) => {
    setActiveSection(id);
    if (typeof window !== 'undefined') {
      const el = document.getElementById(id);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (window.location.hash !== `#${id}`) {
        window.history.replaceState(null, '', `/#${id}`);
      }
    }
  };

  return (
    <ScrollSectionContext.Provider value={{ activeSection, setActiveSection, scrollToSection }}>
      {children}
    </ScrollSectionContext.Provider>
  );
}

export function useScrollSection() {
  const ctx = useContext(ScrollSectionContext);
  if (!ctx) {
    throw new Error('useScrollSection must be used within ScrollSectionProvider');
  }
  return ctx;
}
