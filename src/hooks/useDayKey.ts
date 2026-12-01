import { useEffect, useState } from 'react';
import { dayKey } from '../lib/dailyReading';

/**
 * Today's date on the visitor's clock, kept current: it changes at midnight even
 * if the page stays open, and when the tab comes back after a sleep or a long wait.
 */
export function useDayKey(): string {
  const [day, setDay] = useState(() => dayKey());

  useEffect(() => {
    const update = () => setDay(dayKey());
    let timer: number | undefined;
    const scheduleMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
      timer = window.setTimeout(() => {
        update();
        scheduleMidnight();
      }, nextMidnight.getTime() - now.getTime());
    };
    scheduleMidnight();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, []);

  return day;
}
