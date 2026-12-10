import type { PubLocation } from './types';
import { distanceMiles } from './utils';

export type LivePosition = {
  lat: number;
  lon: number;
  // Metres; how far out the reading may be
  accuracy: number;
};

const METRES_PER_MILE = 1609.344;

/** Metres between two points */
export const metresBetween = (a: { lat: number; lon: number }, b: { lat: number; lon: number }): number =>
  distanceMiles(a.lat, a.lon, b.lat, b.lon) * METRES_PER_MILE;

/** The nearest pub within `metres` of a position, if any */
export const pubWithin = (
  position: LivePosition,
  locations: PubLocation[],
  metres: number,
): PubLocation | null => {
  let nearest: { pub: PubLocation; metres: number } | null = null;
  for (const pub of locations) {
    const distance = metresBetween(position, pub);
    if (distance <= metres && (!nearest || distance < nearest.metres)) {
      nearest = { pub, metres: distance };
    }
  }
  return nearest?.pub ?? null;
};
