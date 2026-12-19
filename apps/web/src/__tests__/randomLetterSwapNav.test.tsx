import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import RandomLetterSwapNav from '@/components/ui/m-random-letter-swap-1';

it('animates on keyboard focus and hover while keeping the links operable', async () => {
  const user = userEvent.setup();
  const onClick = vi.fn();
  render(
    <RandomLetterSwapNav
      links={[
        { label: 'Dashboard', href: '#dashboard', 'aria-current': 'page' },
        { label: 'My Books', href: '#my-books', onClick },
      ]}
    />
  );
  const dashboard = screen.getByRole('link', { name: 'Dashboard' });
  const myBooks = screen.getByRole('link', { name: 'My Books' });
  const dashboardLetters = dashboard.querySelector('[aria-hidden="true"]');
  const myBooksLetters = myBooks.querySelector('[aria-hidden="true"]');

  expect(dashboardLetters).toHaveTextContent(/^Dashboard$/);
  await user.tab();
  expect(dashboard).toHaveFocus();
  expect(dashboard).toHaveAttribute('aria-current', 'page');
  expect(dashboardLetters).toHaveTextContent(/^DD[^D]D/);

  expect(myBooksLetters).toHaveTextContent(/^My Books$/);
  await user.hover(myBooks);
  expect(myBooksLetters).toHaveTextContent(/^MM[^M]M/);
  expect(myBooks).toHaveAccessibleName('My Books');
  expect(myBooks).toHaveAttribute('href', '#my-books');
  await user.click(myBooks);
  expect(onClick).toHaveBeenCalledOnce();
});
