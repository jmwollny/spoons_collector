/** A pub's rarity, from commonest to rarest */
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary';

/** The rarities, rarest first, in the card border colours from SpoonCard.css */
export const RARITIES: ReadonlyArray<{ name: Rarity; color: string }> = [
  { name: 'Legendary', color: '#f59e0b' },
  { name: 'Epic', color: '#8b5cf6' },
  { name: 'Rare', color: '#0284c7' },
  { name: 'Uncommon', color: '#10b981' },
  { name: 'Common', color: '#64748b' },
];

/**
 * How rare a rarity is: 1 for Common up to 5 for Legendary, and 0 for one
 * the app doesn't know (pub data is read from a file, so may have others)
 */
export const rarityRank = (rarity: string): number => {
  const index = RARITIES.findIndex((each) => each.name === rarity);
  return index === -1 ? 0 : RARITIES.length - index;
};
