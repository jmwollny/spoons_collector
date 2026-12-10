import type { SpoonCardProps } from '../SpoonCard';

type CardLook = Pick<SpoonCardProps, 'rarity' | 'visited' | 'size' | 'compact' | 'selected' | 'flipped'>;

/** The card's classes: rarity, size and state, for SpoonCard.css */
export const spoonCardClassName = ({ rarity, visited, size, compact, selected, flipped }: CardLook): string =>
  [
    'spoon-card',
    `rarity-${rarity.toLowerCase()}`,
    !visited && 'unvisited',
    size,
    compact && 'compact',
    selected && 'selected',
    flipped && 'is-flipped',
  ]
    .filter(Boolean)
    .join(' ');
