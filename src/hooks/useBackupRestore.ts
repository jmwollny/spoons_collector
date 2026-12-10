import { useState } from 'react';
import type { VisitEntry } from '../types';
import type { Crawl } from '../crawl';
import type { BackupControls } from '../backupReminder';
import { mergeVisits, parseBackup, type BackupPhotos } from '../backup';
import { hasStoredPhoto, restorePhoto } from '../photos';
import type { CompletedCrawl } from '../crawlScore';
import { plural } from '../utils';

export type BackupStatus = { kind: 'success' | 'error'; text: string } | null;

/** A restore read from a file, waiting for the user to confirm it */
export type PendingRestore = {
  // The backup's visits that aren't here yet
  newVisits: VisitEntry[];
  addedCount: number;
  // How many visits the file holds
  fileCount: number;
  // The backup's crawl, restored only if there's no crawl under way
  crawl: Crawl | null;
  // Whether the backup had a crawl we're not restoring over the current one
  crawlSkipped: boolean;
  // Finished crawls in the backup that aren't here yet
  newCrawlHistory: CompletedCrawl[];
  // The backup's photos that aren't on this device yet
  photos: BackupPhotos;
};

/**
 * The backup's photos to restore: those of visits that, once restored,
 * have a photo, where this device hasn't got it. A visit already here keeps
 * its own photo.
 */
const photosToRestore = async (photos: BackupPhotos, visits: VisitEntry[]): Promise<BackupPhotos> => {
  const withPhoto = new Set(visits.filter((visit) => visit.hasPhoto).map((visit) => visit.id));
  const missing: BackupPhotos = {};
  for (const [id, photo] of Object.entries(photos)) {
    if (withPhoto.has(id) && !(await hasStoredPhoto(id))) missing[id] = photo;
  }
  return missing;
};

type BackupRestoreOptions = {
  visits: VisitEntry[];
  // Adds the backup's new visits to the visits as they are then
  onVisitsRestore: (restored: VisitEntry[]) => void;
  crawl: Crawl | null;
  // Checks a crawl from a backup file; null if it isn't usable
  prepareCrawl: (value: unknown) => Crawl | null;
  onCrawlRestore: (crawl: Crawl) => void;
  backup: BackupControls;
  // The crawls finished, and restoring more from a backup
  crawlHistory?: CompletedCrawl[];
  onCrawlHistoryRestore?: (crawls: CompletedCrawl[]) => void;
};

export type UseBackupRestoreResult = {
  status: BackupStatus;
  pendingRestore: PendingRestore | null;
  backUp: () => Promise<void>;
  readFile: (file: File) => Promise<void>;
  confirmRestore: () => Promise<void>;
  cancelRestore: () => void;
  clearStatus: () => void;
};

/** Backing up to a file and restoring from one, with messages for the user */
export const useBackupRestore = ({
  visits,
  onVisitsRestore,
  crawl,
  prepareCrawl,
  onCrawlRestore,
  backup,
  crawlHistory = [],
  onCrawlHistoryRestore,
}: BackupRestoreOptions): UseBackupRestoreResult => {
  const [status, setStatus] = useState<BackupStatus>(null);
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);

  const backUp = async (): Promise<void> => {
    setStatus(null);
    try {
      const result = await backup.backUp();
      if (!result.saved) {
        // The share sheet was closed without saving
        return;
      }
      // Photos that couldn't be read are reported by the backup reminder
      const withPhotos = result.photoCount > 0 ? ` with ${plural(result.photoCount, 'photo')}` : '';
      setStatus({
        kind: 'success',
        text: `Backed up ${plural(visits.length, 'visit')}${withPhotos}${crawl ? ' and your crawl' : ''}.`,
      });
    } catch (error) {
      setStatus({
        kind: 'error',
        text: `Couldn't save the backup: ${error instanceof Error ? error.message : error}`,
      });
    }
  };

  /** Reads a backup file and, if it has anything new, asks to restore it */
  const readFile = async (file: File): Promise<void> => {
    setStatus(null);
    try {
      const restored = parseBackup(await file.text());
      const { visits: merged, added, addedCount } = mergeVisits(visits, restored.visits);
      const backupCrawl = prepareCrawl(restored.crawl);
      const crawlToRestore = crawl ? null : backupCrawl;
      const knownCrawls = new Set(crawlHistory.map((done) => done.id));
      const newCrawlHistory = restored.crawlHistory.filter((done) => !knownCrawls.has(done.id));
      const photos = await photosToRestore(restored.photos, merged);
      const photoCount = Object.keys(photos).length;
      if (addedCount === 0 && !crawlToRestore && newCrawlHistory.length === 0 && photoCount === 0) {
        setStatus({
          kind: 'success',
          text: 'Nothing to restore: every visit in that backup is already here.',
        });
        return;
      }
      setPendingRestore({
        newVisits: added,
        addedCount,
        fileCount: restored.visits.length,
        crawl: crawlToRestore,
        crawlSkipped: Boolean(backupCrawl && crawl),
        newCrawlHistory,
        photos,
      });
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };

  const confirmRestore = async (): Promise<void> => {
    if (!pendingRestore) return;
    setPendingRestore(null);
    // Photos first, so the visits find them when they're shown
    let photoCount = 0;
    let photosFailed = 0;
    for (const [id, photo] of Object.entries(pendingRestore.photos)) {
      try {
        await restorePhoto(id, photo);
        photoCount++;
      } catch {
        photosFailed++;
      }
    }
    onVisitsRestore(pendingRestore.newVisits);
    if (pendingRestore.crawl) {
      onCrawlRestore(pendingRestore.crawl);
    }
    if (pendingRestore.newCrawlHistory.length > 0) {
      onCrawlHistoryRestore?.(pendingRestore.newCrawlHistory);
    }
    const extras = [
      pendingRestore.crawl && 'your crawl',
      pendingRestore.newCrawlHistory.length > 0 && plural(pendingRestore.newCrawlHistory.length, 'finished crawl'),
      photoCount > 0 && plural(photoCount, 'photo'),
    ].filter(Boolean);
    const restored = `Restored ${plural(pendingRestore.addedCount, 'visit')}${extras.length ? ` and ${extras.join(' and ')}` : ''}.`;
    setStatus(
      photosFailed > 0
        ? { kind: 'error', text: `${restored} ${plural(photosFailed, 'photo')} couldn't be saved on this device.` }
        : { kind: 'success', text: restored },
    );
  };

  return {
    status,
    pendingRestore,
    backUp,
    readFile,
    confirmRestore,
    cancelRestore: (): void => setPendingRestore(null),
    clearStatus: (): void => setStatus(null),
  };
};
