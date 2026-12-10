import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { ScrollSectionProvider } from '@/components/layout/ScrollSectionContext';
import { ScrollWorkspacePage } from '@/components/layout/ScrollWorkspacePage';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';

const BookDetailsPage = lazy(() =>
  import('@/features/library/BookDetailsPage').then((m) => ({ default: m.BookDetailsPage }))
);
const ReaderPage = lazy(() =>
  import('@/features/library/ReaderPage').then((m) => ({ default: m.ReaderPage }))
);
const RoomViewPage = lazy(() =>
  import('@/features/rooms/RoomViewPage').then((m) => ({ default: m.RoomViewPage }))
);
const JoinRoomByCodePage = lazy(() =>
  import('@/features/rooms/JoinRoomByCodePage').then((m) => ({ default: m.JoinRoomByCodePage }))
);
const ProfileSettingsPage = lazy(() =>
  import('@/features/profile/ProfileSettingsPage').then((m) => ({ default: m.ProfileSettingsPage }))
);
const AdminModerationPage = lazy(() =>
  import('@/features/admin/AdminModerationPage').then((m) => ({ default: m.AdminModerationPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

function RouteFallback() {
  return <div className="py-12 text-center text-sm text-muted-foreground">Loading view...</div>;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ScrollSectionProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppShell />
                    </ProtectedRoute>
                  }
                >
                  {/* Scroll-first single continuous page (supports direct deep links & #hashes) */}
                  <Route path="/" element={<ScrollWorkspacePage />} />
                  <Route
                    path="/dashboard"
                    element={<ScrollWorkspacePage initialSection="dashboard" />}
                  />
                  <Route
                    path="/library"
                    element={<ScrollWorkspacePage initialSection="library" />}
                  />
                  <Route
                    path="/rooms"
                    element={<ScrollWorkspacePage initialSection="rooms" />}
                  />
                  <Route
                    path="/community"
                    element={<ScrollWorkspacePage initialSection="community" />}
                  />
                  <Route
                    path="/my-books"
                    element={<ScrollWorkspacePage initialSection="my-books" />}
                  />
                  <Route
                    path="/progress"
                    element={<ScrollWorkspacePage initialSection="progress" />}
                  />

                  {/* Focus / Overlay Routes (scroll internally, preserve return position) */}
                  <Route path="/library/:bookId" element={<BookDetailsPage />} />
                  <Route path="/library/:bookId/read" element={<ReaderPage />} />
                  <Route path="/rooms/join/:code" element={<JoinRoomByCodePage />} />
                  <Route path="/rooms/:roomId" element={<RoomViewPage />} />
                  <Route path="/settings" element={<ProfileSettingsPage />} />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute requireAdmin>
                        <AdminModerationPage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                <Route path="*" element={<Navigate to="/#dashboard" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ScrollSectionProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
