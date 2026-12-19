import { createContext, useContext, useState } from 'react';

export type WorkspaceSectionId =
  | 'dashboard'
  | 'library'
  | 'rooms'
  | 'community'
  | 'my-books'
  | 'progress';

export const LIBRARY_SECTION_ID = 'library';
export const LIBRARY_DESTINATION = `/#${LIBRARY_SECTION_ID}`;
export const DASHBOARD_OVERVIEW_ID = 'dashboard-overview';
export const DASHBOARD_OVERVIEW_DESTINATION = `/#${DASHBOARD_OVERVIEW_ID}`;

export const WORKSPACE_SECTIONS: Array<{
  id: WorkspaceSectionId;
  label: string;
  path: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard' },
  { id: LIBRARY_SECTION_ID, label: 'Explore Library', path: '/library' },
  { id: 'rooms', label: 'Reading Rooms', path: '/rooms' },
  { id: 'community', label: 'Community', path: '/community' },
  { id: 'my-books', label: 'My Books', path: '/my-books' },
  { id: 'progress', label: 'My Progress', path: '/progress' },
];

export function workspaceDestination(id: WorkspaceSectionId) {
  return id === LIBRARY_SECTION_ID ? LIBRARY_DESTINATION : `/#${id}`;
}

interface ScrollSectionContextValue {
  activeSection: WorkspaceSectionId;
  setActiveSection: (id: WorkspaceSectionId) => void;
}

const ScrollSectionContext = createContext<ScrollSectionContextValue | undefined>(undefined);

export function ScrollSectionProvider({ children }: { children: React.ReactNode }) {
  const [activeSection, setActiveSection] = useState<WorkspaceSectionId>('dashboard');

  return (
    <ScrollSectionContext.Provider value={{ activeSection, setActiveSection }}>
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
