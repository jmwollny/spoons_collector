import { describe, expect, it } from 'vitest';
import { RARITIES, rarityRank } from './rarity';

describe('rarityRank', () => {
  it('ranks rarities from Common (1) to Legendary (5)', () => {
    expect(['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'].map(rarityRank)).toEqual([1, 2, 3, 4, 5]);
  });

  it('ranks a rarity it does not know below all others', () => {
    expect(rarityRank('Mythic')).toBe(0);
  });

  it('lists the rarities rarest first', () => {
    expect(RARITIES.map((rarity) => rarity.name)).toEqual(['Legendary', 'Epic', 'Rare', 'Uncommon', 'Common']);
  });
});
