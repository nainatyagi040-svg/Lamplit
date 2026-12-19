import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { SupabaseClient } from '@supabase/supabase-js';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import App from '@/App';
import { AuthProvider } from '@/features/auth/AuthContext';
import { RegisterPage } from '@/features/auth/RegisterPage';
import * as dataModule from '@/lib/data';
import { MockDataAdapter } from '@/lib/data/mockAdapter';
import { SupabaseDataAdapter } from '@/lib/data/supabaseAdapter';

describe('Phase 1 Foundation: Auth, Profile & AppShell', () => {
  it('registers a new student, persists profile updates, and logs out', async () => {
    const client = new MockDataAdapter({ isolatedSession: true });
    const { profile } = await client.signUp({
      email: 'newstudent@lamplit.edu',
      password: 'Password123!',
      displayName: 'Maya Lin',
      institution: 'Tech University',
    });

    expect(profile.role).toBe('reader');
    expect(profile.displayName).toBe('Maya Lin');

    const updated = await client.updateProfile(profile.id, {
      displayName: 'Maya L.',
      presencePrivacy: 'anonymous',
    });
    expect(updated.displayName).toBe('Maya L.');
    expect(updated.presencePrivacy).toBe('anonymous');

    await client.signOut();
    expect(await client.getSession()).toBeNull();
  });

  it('redirects unauthenticated visitors to LoginPage and logs in Alice', async () => {
    window.history.pushState({}, '', '/dashboard');
    render(<App />);

    expect(await screen.findByText(/Sign in to Lamplit/i)).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: /Alice \(Reader\)/i }));
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    await waitFor(() => {
      expect(screen.getByText(/Welcome back, Alice Chen/i)).toBeInTheDocument();
    });
    expect(screen.getByRole('navigation', { name: /Main navigation/i })).toBeInTheDocument();
  });

  it('renders full-page "Lamplit is not configured" in PROD when Supabase is missing and VITE_ALLOW_MOCK is not true', async () => {
    window.localStorage.clear();
    vi.stubEnv('PROD', true);
    vi.stubEnv('VITE_ALLOW_MOCK', 'false');
    vi.stubEnv('VITE_DATA_MODE', 'supabase');
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');

    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /Lamplit is not configured/i })
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign In/i })).not.toBeInTheDocument();
    expect(window.localStorage.getItem('lamplit_mock_db_v1')).toBeNull();
  });

  it('handles email-confirmation signup without creating a fake session or navigating', async () => {
    const signUpMock = vi.fn().mockResolvedValue({
      data: {
        user: { id: 'supa-user-1', email: 'confirm@lamplit.edu' },
        session: null,
      },
      error: null,
    });
    const fakeSupabase = {
      auth: {
        getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
        signUp: signUpMock,
      },
    } as unknown as SupabaseClient;

    const adapter = new SupabaseDataAdapter(fakeSupabase);
    const adapterRes = await adapter.signUp({
      email: 'confirm@lamplit.edu',
      password: 'Password123!',
      displayName: 'Confirm User',
      institution: 'MIT',
    });

    expect(signUpMock).toHaveBeenCalledWith({
      email: 'confirm@lamplit.edu',
      password: 'Password123!',
      options: { data: { display_name: 'Confirm User', institution: 'MIT' } },
    });
    expect(adapterRes.needsEmailConfirmation).toBe(true);
    expect(adapterRes.session).toBeNull();

    vi.spyOn(dataModule, 'getDataClient').mockReturnValue(adapter);
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/register']}>
          <RegisterPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const user = userEvent.setup();
    await user.type(await screen.findByLabelText(/Display Name/i), 'Confirm User');
    await user.type(screen.getByLabelText(/Email/i), 'confirm@lamplit.edu');
    await user.type(screen.getByLabelText(/Password/i), 'Password123!');
    await user.click(screen.getByRole('button', { name: /Create Account/i }));

    expect(
      await screen.findByText(/Check your email to confirm your account, then sign in\./i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Go to Sign In/i })).toHaveAttribute('href', '/login');
    vi.restoreAllMocks();
  });
});
