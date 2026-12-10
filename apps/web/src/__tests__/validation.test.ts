import { describe, expect, it } from 'vitest';
import { computeRemainingTimerSeconds } from '@/lib/data/client';
import { formatDuration, getInitials } from '@/lib/utils';
import {
  createRoomSchema,
  loginSchema,
  registerSchema,
  reviewSchema,
} from '@/types/domain';

describe('Utility & Validation Unit Tests', () => {
  it('formats durations as MM:SS', () => {
    expect(formatDuration(1500)).toBe('25:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(-10)).toBe('00:00');
  });

  it('extracts initials cleanly', () => {
    expect(getInitials('Alice Chen')).toBe('AC');
    expect(getInitials('Reader')).toBe('RE');
    expect(getInitials('')).toBe('L');
  });

  it('computes synchronized remaining timer seconds from startedAt timestamp', () => {
    const startedAt = new Date(100_000).toISOString();
    expect(
      computeRemainingTimerSeconds(
        { timerStatus: 'running', timerRemainingSec: 1500, timerStartedAt: startedAt },
        115_000
      )
    ).toBe(1485);

    expect(
      computeRemainingTimerSeconds(
        { timerStatus: 'paused', timerRemainingSec: 900, timerStartedAt: startedAt },
        150_000
      )
    ).toBe(900);
  });

  it('validates auth, room creation, and review schemas', () => {
    expect(loginSchema.safeParse({ email: 'bad', password: '123' }).success).toBe(false);
    expect(
      registerSchema.safeParse({
        displayName: 'Maya Lin',
        email: 'maya@lamplit.edu',
        password: 'Password123!',
      }).success
    ).toBe(true);

    expect(
      createRoomSchema.safeParse({
        name: 'Silent Study',
        visibility: 'public',
        theme: 'cozy_library',
        mode: 'silent',
        maxCapacity: 25,
      }).success
    ).toBe(true);

    expect(reviewSchema.safeParse({ rating: 6, comment: 'Too high' }).success).toBe(false);
  });
});
