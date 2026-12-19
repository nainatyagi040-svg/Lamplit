"use client";

import { useState, type ComponentPropsWithoutRef } from 'react';
import { motion, useReducedMotion, type Transition } from 'framer-motion';
import { cn } from '@/lib/utils';

const alphabet = 'abcdefghijklmnopqrstuvwxyz';

type RandomLetterSwapProps = {
  label: string;
  className?: string;
  staggerDuration?: number;
  transition?: Transition;
} & Pick<ComponentPropsWithoutRef<'a'>, 'href' | 'onClick' | 'aria-current'>;

export function RandomLetterSwap({
  label,
  className,
  staggerDuration = 0.025,
  transition = { duration: 0.6, type: 'spring' },
  href,
  onClick,
  'aria-current': ariaCurrent,
}: RandomLetterSwapProps) {
  const reducedMotion = useReducedMotion();
  const [swap, setSwap] = useState<{ id: number; letters: string[] }>({ id: 0, letters: [] });
  const letters = Array.from(label);

  function play() {
    if (reducedMotion) return;

    const randomLetters = letters.map((letter) => {
      if (/\s/.test(letter)) return '';
      const choices = alphabet.replace(letter.toLowerCase(), '');
      const randomLetter = choices.charAt(Math.floor(Math.random() * choices.length));
      return letter === letter.toUpperCase() ? randomLetter.toUpperCase() : randomLetter;
    });
    setSwap((previous) => ({ id: previous.id + 1, letters: randomLetters }));
  }

  const content = (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="inline-flex whitespace-pre align-top">
        {letters.map((letter, index) => (
          <span key={index} className="relative overflow-hidden">
            {reducedMotion || !swap.letters[index] ? letter : (
              <>
                <span className="invisible">{letter}</span>
                <motion.span
                  key={swap.id}
                  className="absolute inset-0"
                  initial={{ y: '0%' }}
                  animate={{ y: '-200%' }}
                  transition={{
                    ...transition,
                    delay: (transition.delay ?? 0) + index * staggerDuration,
                  }}
                >
                  <span className="block">{letter}</span>
                  <span className="block text-center">{swap.letters[index]}</span>
                  <span className="block">{letter}</span>
                </motion.span>
              </>
            )}
          </span>
        ))}
      </span>
    </>
  );

  if (href !== undefined) {
    return (
      <motion.a
        href={href}
        onClick={onClick}
        aria-current={ariaCurrent}
        className={className}
        onHoverStart={play}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) play();
        }}
      >
        {content}
      </motion.a>
    );
  }

  return (
    <motion.span className={cn('inline-block', className)} onHoverStart={play}>
      {content}
    </motion.span>
  );
}
