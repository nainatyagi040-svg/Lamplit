import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { resetMockDatabase } from '@/lib/data/mockAdapter';

beforeEach(() => {
  resetMockDatabase();
});
