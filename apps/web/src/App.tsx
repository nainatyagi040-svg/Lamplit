import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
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
              <Route
                path="/rooms"
                element={
                  <PlaceholderPage
                    title="Reading Rooms"
                    description="Silent Together virtual rooms, live presence, and shared timer arrive in Phase 3."
                    phase="Phase 3: Virtual Reading Rooms"
                  />
                }
              />
              <Route
                path="/progress"
                element={
                  <PlaceholderPage
                    title="My Progress"
                    description="Reading session history and goals arrive in Phase 3."
                    phase="Phase 3: Reading Progress"
                  />
                }
              />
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
                    <PlaceholderPage
                      title="Moderation & Admin"
                      description="Moderation queue and public-domain book import arrive in Phase 3."
                      phase="Phase 3: Moderation & Admin"
                    />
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
