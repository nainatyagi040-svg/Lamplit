"use client";

import type { ComponentPropsWithoutRef } from 'react';
import { RandomLetterSwap } from '@/components/ui/random-letter-swap';

type NavItem = Pick<ComponentPropsWithoutRef<'a'>, 'onClick' | 'aria-current' | 'className'> & {
  label: string;
  href: string;
};

type RandomLetterSwapNavProps = ComponentPropsWithoutRef<'nav'> & {
  links?: readonly NavItem[];
};

const demoLinks = ['Home', 'Work', 'About', 'Blog', 'Contact'].map((label) => ({
  label,
  href: `#${label.toLowerCase()}`,
  className: 'cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground',
}));

export default function RandomLetterSwapNav({
  links = demoLinks,
  className = 'flex flex-wrap items-center justify-center gap-8',
  'aria-label': ariaLabel = 'Main navigation',
  ...props
}: RandomLetterSwapNavProps) {
  return (
    <nav {...props} aria-label={ariaLabel} className={className}>
      {links.map((link) => (
        <RandomLetterSwap
          {...link}
          key={link.href}
          staggerDuration={0.025}
          transition={{ duration: 0.6, type: 'spring' }}
        />
      ))}
    </nav>
  );
}
