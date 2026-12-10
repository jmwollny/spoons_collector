import { useLayoutEffect, useRef, useState } from 'react';

// The cards are never shorter than this, even when the stats card is
// (e.g. before any visits). App.css's min-height for the stats card matches.
export const MIN_CARD_HEIGHT = 420;

export type UseStatsCardHeightResult = {
  // For the Your stats card's root element
  statsCard: React.RefObject<HTMLDivElement | null>;
  height: number;
};

/**
 * The height of the Your stats card, kept up to date as it changes, so the
 * other cards can match it
 */
export const useStatsCardHeight = (): UseStatsCardHeightResult => {
  const statsCard = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const card = statsCard.current;
    if (!card) return;
    const measure = (): void => setHeight(card.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return (): void => observer.disconnect();
  }, []);
  return { statsCard, height: Math.max(height, MIN_CARD_HEIGHT) };
};
