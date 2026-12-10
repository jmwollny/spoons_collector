import { useEffect, useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import { PHOTOS_ONLINE, pubPhotoUrl, type PhotoPub } from '../pubPhoto';
import { cachedPubPhotoUrl, keepPubPhoto, pubPhotosVersion, subscribeToPubPhotos } from '../pubPhotoCache';

// For useSyncExternalStore when nothing is kept: never calls back
const subscribeToNothing = (): (() => void) => (): void => {};
const zero = (): number => 0;

/**
 * The pub's photo address, as pubPhotoUrl, but in a shareable build of the
 * Android app, the copy kept on the phone once there is one.
 */
export const usePubPhotoUrl = (pub: PhotoPub, online = PHOTOS_ONLINE): string | null => {
  const keeps = online && Capacitor.isNativePlatform();
  // Shows the kept copies once they're known
  useSyncExternalStore(keeps ? subscribeToPubPhotos : subscribeToNothing, keeps ? pubPhotosVersion : zero);
  const url = pubPhotoUrl(pub, online);
  const kept = keeps && url ? cachedPubPhotoUrl(pub) : null;

  useEffect(() => {
    if (keeps && url && !kept) void keepPubPhoto(pub);
    // Pubs come from the data, the same object each render
  }, [keeps, url, kept, pub]);

  return kept ?? url;
};
