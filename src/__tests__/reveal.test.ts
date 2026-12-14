import { describe, it, expect } from 'vitest';
import {
  rowDelays,
  REVEAL_TOTAL_MS,
  REVEAL_ROWS,
  REVEAL_FADE_MS,
  REVEAL_STEP_MS
} from '../data/reveal';

describe('rowDelays (NEX-022)', () => {
  it('returns empty array for empty input', () => {
    expect(rowDelays([])).toEqual([]);
  });

  it('assigns 0/120/240/360/480 ms for 5 rows of 2 columns (10 cards)', () => {
    const tops = [0, 0, 100, 100, 200, 200, 300, 300, 400, 400];
    expect(rowDelays(tops)).toEqual([0, 0, 120, 120, 240, 240, 360, 360, 480, 480]);
    expect(Math.max(...rowDelays(tops)) + REVEAL_FADE_MS).toBe(REVEAL_TOTAL_MS);
  });

  it('caps 6th and later rows at 5th row delay so total never exceeds 1000 ms', () => {
    const tops = Array.from({ length: 12 }, (_, r) => r * 80);
    const delays = rowDelays(tops);
    const maxDelay = (REVEAL_ROWS - 1) * REVEAL_STEP_MS;
    expect(delays.slice(0, 5)).toEqual([0, 120, 240, 360, 480]);
    expect(delays.slice(5)).toEqual(Array(7).fill(maxDelay));
    expect(Math.max(...delays) + REVEAL_FADE_MS).toBeLessThanOrEqual(REVEAL_TOTAL_MS);
  });

  it('treats cards within ±2 px tolerance as the same row', () => {
    expect(rowDelays([10, 11, 12])).toEqual([0, 0, 0]);
  });
});
