import type { PubLocation } from './types';

/**
 * Where pub photos come from. Normal builds use our own copies in
 * public/images (fast, and offline in the app). A shareable build
 * (`npm run build:shareable`) loads them from Wetherspoon's own site
 * instead, so the photos aren't redistributed inside it; in the Android
 * app, each is then kept on the phone once shown (see pubPhotoCache.ts).
 */
export const PHOTOS_ONLINE = import.meta.env.VITE_PUB_PHOTOS === 'online';

export type PhotoPub = Pick<PubLocation, 'id' | 'imgType' | 'imgUrl'>;

/** The pub's photo address, or null if it has none */
export const pubPhotoUrl = (pub: PhotoPub, online = PHOTOS_ONLINE): string | null => {
  if (!pub.imgType) return null;
  return online ? pub.imgUrl : `/images/${pub.id}.webp`;
};
