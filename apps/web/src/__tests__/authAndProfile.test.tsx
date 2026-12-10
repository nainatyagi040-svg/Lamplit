import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '@/App';
import { MockDataAdapter } from '@/lib/data/mockAdapter';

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
});
