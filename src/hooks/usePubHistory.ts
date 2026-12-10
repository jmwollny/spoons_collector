import { useEffect, useSyncExternalStore } from 'react';
import { PHOTOS_ONLINE } from '../pubPhoto';
import {
  loadPubHistory,
  pubHistoriesVersion,
  pubHistoryNow,
  subscribeToPubHistories,
  type HistoryPub,
  type PubHistory,
} from '../pubHistory';

/**
 * The pub's history: in a normal build, the one in the data; in a
 * shareable one, loaded from Wetherspoon's site (only while `needed`).
 */
export const usePubHistory = (pub: HistoryPub, needed = true, online = PHOTOS_ONLINE): PubHistory => {
  useSyncExternalStore(subscribeToPubHistories, pubHistoriesVersion);
  const history = pubHistoryNow(pub, online);
  const historyId = pub.historyId;
  const toLoad = needed && online && !pub.history && historyId && history.status !== 'ready';

  useEffect(() => {
    // A failed history is tried again each time it's needed
    if (toLoad) void loadPubHistory(historyId);
  }, [toLoad, historyId]);

  return history;
};
