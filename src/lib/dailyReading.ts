import { DECK, SPREADS, type SpreadId } from '../data/cards';
import type { DrawnCard } from './deck';
import { cardsNeeded, type ReadingState } from './readingMachine';

/**
 * One reading per day. The finished reading is kept in the visitor's own browser
 * (localStorage: no cookies, no server) together with the day it was drawn, so the
 * same cards come back all day and a new reading opens up the next morning.
 */
const STORAGE_KEY = 'jolatarot:daily-reading';

export interface SavedReading {
  /** The day it was drawn, YYYY-MM-DD on the visitor's own clock. */
  day: string;
  spread: SpreadId;
  /** In position order: the first card is the first position of the spread. */
  cards: DrawnCard[];
}

/** The day on the visitor's own clock, as YYYY-MM-DD. A new day starts at their midnight. */
export function dayKey(now: Date = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** localStorage can throw (blocked storage, sandboxed frames), so every use goes through here. */
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isSpreadId(value: unknown): value is SpreadId {
  return typeof value === 'string' && (Object.keys(SPREADS) as string[]).includes(value);
}

/** Reads what was stored and trusts none of it: anything odd counts as "nothing saved". */
function parse(raw: string | null): SavedReading | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return null;
    const { day, spread, cards } = data as Record<string, unknown>;
    if (typeof day !== 'string' || !isSpreadId(spread) || !Array.isArray(cards)) return null;
    if (cards.length !== cardsNeeded(spread)) return null;

    const drawn: DrawnCard[] = [];
    for (const entry of cards as unknown[]) {
      if (typeof entry !== 'object' || entry === null) return null;
      const { id, reversed } = entry as Record<string, unknown>;
      const card = DECK.find((c) => c.id === id);
      if (!card || typeof reversed !== 'boolean' || drawn.some((d) => d.card.id === card.id)) return null;
      drawn.push({ card, reversed });
    }
    return { day, spread, cards: drawn };
  } catch {
    return null;
  }
}

/** Today's reading if one was already drawn today, otherwise null. */
export function loadSavedReading(now: Date = new Date()): SavedReading | null {
  const store = storage();
  if (!store) return null;
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
  const saved = parse(raw);
  return saved && saved.day === dayKey(now) ? saved : null;
}

/**
 * Remembers a finished reading as today's. The first reading of the day wins:
 * if one is already saved for today (say from a second tab), it is left alone.
 */
export function saveReading(state: Pick<ReadingState, 'spread' | 'layout' | 'picks'>, now: Date = new Date()): void {
  const store = storage();
  if (!store || loadSavedReading(now)) return;
  const cards = state.picks.flatMap((i) => (state.layout[i] ? [state.layout[i]] : []));
  if (cards.length !== cardsNeeded(state.spread)) return;
  const payload = {
    day: dayKey(now),
    spread: state.spread,
    cards: cards.map(({ card, reversed }) => ({ id: card.id, reversed })),
  };
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage full or blocked: the reading still works for this visit.
  }
}

/** The finished reading as the state machine's "revealed" state. */
export function stateFromSaved(saved: SavedReading): ReadingState {
  return {
    phase: 'revealed',
    spread: saved.spread,
    layout: saved.cards,
    picks: saved.cards.map((_, i) => i),
    round: 0,
  };
}
