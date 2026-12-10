import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { AdminModerationPage } from '@/features/admin/AdminModerationPage';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { BookDetailsPage } from '@/features/library/BookDetailsPage';
import { ExploreLibraryPage } from '@/features/library/ExploreLibraryPage';
import { MyBooksPage } from '@/features/library/MyBooksPage';
import { ReaderPage } from '@/features/library/ReaderPage';
import { ProfileSettingsPage } from '@/features/profile/ProfileSettingsPage';
import { MyProgressPage } from '@/features/progress/MyProgressPage';
import { JoinRoomByCodePage } from '@/features/rooms/JoinRoomByCodePage';
import { ReadingRoomsPage } from '@/features/rooms/ReadingRoomsPage';
import { RoomViewPage } from '@/features/rooms/RoomViewPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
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
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/library" element={<ExploreLibraryPage />} />
              <Route path="/library/:bookId" element={<BookDetailsPage />} />
              <Route path="/library/:bookId/read" element={<ReaderPage />} />
              <Route path="/my-books" element={<MyBooksPage />} />
              <Route path="/rooms" element={<ReadingRoomsPage />} />
              <Route path="/rooms/join/:code" element={<JoinRoomByCodePage />} />
              <Route path="/rooms/:roomId" element={<RoomViewPage />} />
              <Route path="/progress" element={<MyProgressPage />} />
              <Route
                path="/community"
                element={
                  <PlaceholderPage
                    title="Community"
                    description="Book clubs, chapter discussions, and reading partners are scheduled for Phase 4."
                    phase="Phase 4: Social Community (Optional)"
                  />
                }
              />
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

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
