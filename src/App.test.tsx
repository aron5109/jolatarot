import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { DECK } from './data/cards';
import { dayKey } from './lib/dailyReading';
import { advance } from './test/timers';

const READINGS = new Set(DECK.flatMap((c) => [c.upright, c.reversed]));

async function flushPromises() {
  await act(async () => {
    await Promise.resolve();
  });
}

function choices() {
  return within(screen.getByRole('list', { name: 'Spilin á borðinu' })).getAllByRole('button');
}

function readingTexts(): string[] {
  return Array.from(document.querySelectorAll('.reading__text')).map((p) => p.textContent ?? '');
}

function shuffleAndWait() {
  fireEvent.click(screen.getAllByRole('button', { name: 'Stokka spilin' })[0]);
  advance(1400);
}

function drawThree() {
  shuffleAndWait();
  choices().slice(0, 3).forEach((c) => fireEvent.click(c));
  advance(2400);
}

describe('App', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('renders the Icelandic landing composition', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Jólatarot' })).toBeInTheDocument();
    expect(screen.getByText('Spilin sem sjá jólin fyrir')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Stokka spilin' })).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'Þrjú spil' })).toBeChecked();
  });

  it('shuffles, lets the visitor pick three cards and reveals the reading', () => {
    render(<App />);
    shuffleAndWait();
    const cards = choices();
    expect(cards).toHaveLength(9);

    fireEvent.click(cards[2]);
    fireEvent.click(cards[2]);
    expect(cards[2]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Tvö spil eftir.')).toBeInTheDocument();
    fireEvent.click(cards[5]);
    fireEvent.click(cards[8]);

    advance(2400);
    expect(screen.getByRole('heading', { name: 'Lesturinn þinn' })).toHaveFocus();
    const texts = readingTexts();
    expect(texts).toHaveLength(3);
    texts.forEach((t) => expect(READINGS.has(t)).toBe(true));
    expect(screen.getByText(/Lesturinn þinn er tilbúinn\. Aðventan: .+\. Jólin: .+\. Árið 2027: .+\./)).toBeInTheDocument();
  });

  it('allows one reading a day: no "Ný lögn", a note instead', () => {
    render(<App />);
    drawThree();
    expect(readingTexts()).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Ný lögn/ })).not.toBeInTheDocument();
    expect(screen.getByText('Þú hefur þegar dregið í dag. Komdu aftur á morgun.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Afrita lestur/ })).toBeEnabled();
  });

  it('starts a new reading after "Ný lögn" once the next day has begun', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 23, 50));
    render(<App />);
    drawThree();
    expect(screen.queryByRole('button', { name: /Ný lögn/ })).not.toBeInTheDocument();

    // The page stays open past midnight.
    act(() => {
      vi.advanceTimersByTime(11 * 60 * 1000);
    });
    expect(screen.queryByText(/Komdu aftur á morgun/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Ný lögn/ }));
    advance(600);
    expect(screen.queryByRole('heading', { name: 'Lesturinn þinn' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Stokka spilin' })[0]).toHaveFocus();

    shuffleAndWait();
    expect(choices()).toHaveLength(9);
  });

  it('shows the same reading again when the page is opened later the same day', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    const first = render(<App />);
    drawThree();
    const texts = readingTexts();
    first.unmount();

    vi.setSystemTime(new Date(2026, 11, 1, 20, 0));
    render(<App />);
    expect(readingTexts()).toEqual(texts);
    expect(screen.getByRole('heading', { name: 'Lesturinn þinn' })).not.toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Stokka spilin' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ný lögn/ })).not.toBeInTheDocument();
    expect(screen.getByText('Þú hefur þegar dregið í dag. Komdu aftur á morgun.')).toBeInTheDocument();
  });

  it('remembers a one-card reading and its spread', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    const first = render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Eitt spil' }));
    shuffleAndWait();
    fireEvent.click(choices()[4]);
    advance(1400);
    const texts = readingTexts();
    first.unmount();

    render(<App />);
    expect(readingTexts()).toEqual(texts);
    expect(screen.getByRole('radio', { name: 'Eitt spil' })).toBeChecked();
  });

  it('counts the reading as drawn once the last card is down, even if the page closes mid-flip', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    const first = render(<App />);
    shuffleAndWait();
    choices().slice(0, 3).forEach((c) => fireEvent.click(c));
    advance(200); // cards are still turning
    first.unmount();

    render(<App />);
    expect(readingTexts()).toHaveLength(3);
  });

  it('offers a fresh table the day after', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    const first = render(<App />);
    drawThree();
    first.unmount();

    vi.setSystemTime(new Date(2026, 11, 2, 8, 0));
    render(<App />);
    expect(readingTexts()).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'Stokka spilin' })).toHaveLength(2);
  });

  it('does not deal a second reading when another tab already drew today’s', () => {
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    render(<App />);
    // Another tab finishes a reading while this one sits on an empty table.
    const drawnElsewhere = [DECK[11], DECK[3]];
    window.localStorage.setItem(
      'jolatarot:daily-reading',
      JSON.stringify({
        day: dayKey(),
        spread: 'one',
        cards: [{ id: drawnElsewhere[0].id, reversed: false }],
      }),
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Stokka spilin' })[0]);
    advance(1400);
    expect(screen.queryByRole('list', { name: 'Spilin á borðinu' })).not.toBeInTheDocument();
    expect(readingTexts()).toEqual([drawnElsewhere[0].upright]);
    expect(screen.queryByRole('button', { name: /Ný lögn/ })).not.toBeInTheDocument();
  });

  it('keeps working when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<App />);
    drawThree();
    expect(readingTexts()).toHaveLength(3);
    // Still one a day for as long as the page is open.
    expect(screen.queryByRole('button', { name: /Ný lögn/ })).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it('draws a single card when "Eitt spil" is chosen', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: 'Eitt spil' }));
    shuffleAndWait();
    fireEvent.click(choices()[4]);
    advance(1400);
    expect(readingTexts()).toHaveLength(1);
    expect(screen.getByText('Jólaspilið þitt', { selector: '.reading__position' })).toBeInTheDocument();
  });

  it('locks the spread picker while a reading is in progress', () => {
    render(<App />);
    shuffleAndWait();
    expect(screen.getByRole('radio', { name: 'Eitt spil' })).toBeDisabled();
  });

  it('moves keyboard focus to the first card once they are dealt', () => {
    render(<App />);
    const deck = screen.getAllByRole('button', { name: 'Stokka spilin' })[0];
    deck.focus();
    fireEvent.click(deck);
    advance(1400);
    expect(choices()[0]).toHaveFocus();
  });

  it('copies the reading and confirms with "Afritað!"', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<App />);
    shuffleAndWait();
    choices().slice(0, 3).forEach((c) => fireEvent.click(c));
    advance(2400);

    fireEvent.click(screen.getByRole('button', { name: /Afrita lestur/ }));
    await flushPromises();
    expect(writeText).toHaveBeenCalledOnce();
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toMatch(/^Jólatarot – lesturinn minn/);
    readingTexts().forEach((t) => expect(copied).toContain(t));
    expect(screen.getByRole('button', { name: /Afritað!/ })).toBeInTheDocument();
    advance(2300);
    expect(screen.getByRole('button', { name: /Afrita lestur/ })).toBeInTheDocument();
  });

  it('explains when copying fails', async () => {
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('nei')) },
      configurable: true,
    });
    render(<App />);
    shuffleAndWait();
    choices().slice(0, 3).forEach((c) => fireEvent.click(c));
    advance(2400);
    fireEvent.click(screen.getByRole('button', { name: /Afrita lestur/ }));
    await flushPromises();
    expect(screen.getByText(/Ekki tókst að afrita sjálfkrafa/)).toBeInTheDocument();
  });

  it('uses short timings with reduced motion', () => {
    const original = window.matchMedia;
    window.matchMedia = ((query: string) => ({
      matches: query.includes('reduce'),
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    try {
      render(<App />);
      expect(document.querySelector('main')).toHaveAttribute('data-reduced-motion', 'true');
      fireEvent.click(screen.getAllByRole('button', { name: 'Stokka spilin' })[0]);
      advance(200);
      choices().slice(0, 3).forEach((c) => fireEvent.click(c));
      advance(300);
      expect(readingTexts()).toHaveLength(3);
    } finally {
      window.matchMedia = original;
    }
  });

  it('lists all 22 cards in the gallery', () => {
    render(<App />);
    expect(document.querySelectorAll('.gallery__item')).toHaveLength(22);
  });
});
