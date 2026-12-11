import '@testing-library/jest-dom/vitest';
import { beforeEach } from 'vitest';
import { resetMockDatabase } from '@/lib/data/mockAdapter';

if (typeof HTMLCanvasElement !== 'undefined') {
  HTMLCanvasElement.prototype.getContext = (() => null) as typeof HTMLCanvasElement.prototype.getContext;
}

beforeEach(() => {
  resetMockDatabase();
});
