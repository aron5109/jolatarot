import { useLayoutEffect, useRef } from 'react';
import { DECK } from '../data/cards';
import { CardFace } from './TarotCard';

/**
 * A card name under its card. The cells are narrow, so a long single word
 * (Möndlugrauturinn, Aðventukransinn, Vetrarsólstöður…) would run into the next
 * card's name. This shrinks the text only as far as its longest word needs to fit.
 */
function GalleryName({ name }: { name: string }) {
  const ref = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const fit = () => {
      el.style.fontSize = '';
      const room = el.clientWidth;
      const need = el.scrollWidth;
      // room is 0 while the gallery is closed; it is fitted again when it opens.
      if (room > 0 && need > room) {
        el.style.fontSize = `${(parseFloat(getComputedStyle(el).fontSize) * room * 0.97) / need}px`;
      }
    };

    fit();
    if (typeof ResizeObserver === 'undefined') return;

    let frame = 0;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    });
    observer.observe(el);
    void document.fonts?.ready.then(fit);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [name]);

  return (
    <p ref={ref} className="gallery__name">
      {name}
    </p>
  );
}

/** All 22 cards, upright, with their keywords. */
export function Gallery() {
  return (
    <details className="gallery">
      <summary className="gallery__summary">Skoða öll 22 spilin</summary>
      <ul className="gallery__grid">
        {DECK.map((card) => (
          <li key={card.id} className="gallery__item">
            <div className="gallery__card" aria-hidden="true">
              <CardFace drawn={{ card, reversed: false }} />
            </div>
            <GalleryName name={card.name} />
            <p className="gallery__keywords">{card.keywords.join(' · ')}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
