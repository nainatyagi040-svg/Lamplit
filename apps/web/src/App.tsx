import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { PlaceholderPage } from '@/components/layout/PlaceholderPage';
import { AuthProvider } from '@/features/auth/AuthContext';
import { LoginPage } from '@/features/auth/LoginPage';
import { ProtectedRoute } from '@/features/auth/ProtectedRoute';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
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
              <Route
                path="/library"
                element={
                  <PlaceholderPage
                    title="Explore Library"
                    description="Public-domain catalogue, filters, reader, and student resources arrive in Phase 2."
                    phase="Phase 2: Digital Library"
                  />
                }
              />
              <Route
                path="/my-books"
                element={
                  <PlaceholderPage
                    title="My Books"
                    description="Personal bookshelf, bookmarks, and private notes arrive in Phase 2."
                    phase="Phase 2: Digital Library"
                  />
                }
              />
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
