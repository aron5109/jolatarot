import { afterEach, describe, expect, it, vi } from 'vitest';
import { DECK } from '../data/cards';
import { dayKey, loadSavedReading, saveReading, stateFromSaved } from './dailyReading';
import type { DrawnCard } from './deck';
import { readingReducer, initialReadingState, type ReadingState } from './readingMachine';

const KEY = 'jolatarot:daily-reading';
const layout: DrawnCard[] = DECK.slice(0, 9).map((card, i) => ({ card, reversed: i % 2 === 1 }));
const finished: Pick<ReadingState, 'spread' | 'layout' | 'picks'> = { spread: 'three', layout, picks: [4, 1, 7] };

// Local noon, so the date doesn't depend on the machine's time zone.
const noon = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0);

afterEach(() => vi.restoreAllMocks());

describe('dayKey', () => {
  it('is the visitor’s local date, zero-padded', () => {
    expect(dayKey(noon(2026, 12, 1))).toBe('2026-12-01');
    expect(dayKey(new Date(2026, 11, 24, 23, 59, 59))).toBe('2026-12-24');
    expect(dayKey(new Date(2026, 11, 25, 0, 0, 1))).toBe('2026-12-25');
  });
});

describe('daily reading storage', () => {
  it('brings back the same cards, in order, on the same day', () => {
    saveReading(finished, noon(2026, 12, 1));
    const saved = loadSavedReading(new Date(2026, 11, 1, 23, 59));
    expect(saved?.spread).toBe('three');
    expect(saved?.cards.map((c) => c.card.id)).toEqual([layout[4], layout[1], layout[7]].map((c) => c.card.id));
    expect(saved?.cards.map((c) => c.reversed)).toEqual([false, true, true]);
  });

  it('is empty the next day', () => {
    saveReading(finished, noon(2026, 12, 1));
    expect(loadSavedReading(new Date(2026, 11, 2, 0, 0, 1))).toBeNull();
  });

  it('keeps the first reading of the day', () => {
    saveReading(finished, noon(2026, 12, 1));
    saveReading({ spread: 'three', layout, picks: [0, 2, 3] }, noon(2026, 12, 1));
    expect(loadSavedReading(noon(2026, 12, 1))?.cards[0].card.id).toBe(layout[4].card.id);
  });

  it('lets a new day replace yesterday’s reading', () => {
    saveReading(finished, noon(2026, 12, 1));
    saveReading({ spread: 'one', layout, picks: [3] }, noon(2026, 12, 2));
    const saved = loadSavedReading(noon(2026, 12, 2));
    expect(saved?.spread).toBe('one');
    expect(saved?.cards).toHaveLength(1);
  });

  it('does not save a reading that is not finished', () => {
    saveReading({ spread: 'three', layout, picks: [4, 1] }, noon(2026, 12, 1));
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('treats damaged or tampered data as nothing saved', () => {
    const today = dayKey(noon(2026, 12, 1));
    const card = (id: string, reversed = false) => ({ id, reversed });
    const bad = [
      'not json',
      'null',
      '[]',
      JSON.stringify({ day: today, spread: 'five', cards: [card('skatan')] }),
      JSON.stringify({ day: today, spread: 'one', cards: [] }),
      JSON.stringify({ day: today, spread: 'one', cards: [card('ekki-spil')] }),
      JSON.stringify({ day: today, spread: 'one', cards: [{ id: 'skatan', reversed: 'já' }] }),
      JSON.stringify({ day: today, spread: 'three', cards: [card('skatan'), card('skatan'), card('gryla')] }),
      JSON.stringify({ day: 20261201, spread: 'one', cards: [card('skatan')] }),
    ];
    for (const raw of bad) {
      window.localStorage.setItem(KEY, raw);
      expect(loadSavedReading(noon(2026, 12, 1)), raw).toBeNull();
    }
  });

  it('carries on without a reading when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => saveReading(finished, noon(2026, 12, 1))).not.toThrow();
    expect(loadSavedReading(noon(2026, 12, 1))).toBeNull();
  });
});

describe('stateFromSaved and RESTORE', () => {
  it('puts a saved reading on the table as a finished reading', () => {
    saveReading(finished, noon(2026, 12, 1));
    const saved = loadSavedReading(noon(2026, 12, 1));
    expect(saved).not.toBeNull();
    const state = stateFromSaved(saved!);
    expect(state.phase).toBe('revealed');
    expect(state.picks).toEqual([0, 1, 2]);
    expect(state.layout[2].card.id).toBe(layout[7].card.id);
  });

  it('restores only on an empty table, and only a complete reading', () => {
    const cards = layout.slice(0, 3);
    const restored = readingReducer(initialReadingState, { type: 'RESTORE', spread: 'three', layout: cards, picks: [0, 1, 2] });
    expect(restored).toMatchObject({ phase: 'revealed', spread: 'three', picks: [0, 1, 2] });
    expect(readingReducer(restored, { type: 'RESTORE', spread: 'one', layout: cards, picks: [0] })).toBe(restored);
    expect(
      readingReducer(initialReadingState, { type: 'RESTORE', spread: 'three', layout: cards, picks: [0, 1] }),
    ).toBe(initialReadingState);
  });
});
