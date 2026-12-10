import { useState } from 'react';
import type { VisitEntry } from '../types';
import type { Crawl } from '../crawl';
import { collectPhotos, exportBackup } from '../backup';
import type { CompletedCrawl } from '../crawlScore';
import { addDays, isBackupReminderDue, SNOOZE_DAYS, visitsSignature, type BackupRecord } from '../backupReminder';

// When this device last made a backup, and a fingerprint of the visits it
// held, so the reminder knows whether anything has changed since. Only for
// the reminder, so they live in local storage.
const lastBackupKey = 'spoons-collector-last-backup';
const lastBackupSignatureKey = 'spoons-collector-last-backup-signature';
// "Later" puts the reminder off until this date
const snoozeKey = 'spoons-collector-backup-snoozed-until';
// Whether backups include visits' photos: on unless the user turns it off
const includePhotosKey = 'spoons-collector-backup-photos';

const read = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Only the reminder is affected
  }
};

/** How a backup went */
export type BackupResult = {
  // False if the user closed the share sheet without saving
  saved: boolean;
  // Photos in the backup
  photoCount: number;
  // Photos of visits that couldn't be read, so aren't in the backup
  unreadablePhotos: number;
};

export type UseBackupResult = {
  lastBackup: string | null;
  backUp: () => Promise<BackupResult>;
  // Photos left out of the last backup saved, until clearUnreadablePhotos
  unreadablePhotos: number;
  clearUnreadablePhotos: () => void;
  isReminderDue: boolean;
  snooze: () => void;
  includePhotos: boolean;
  toggleIncludePhotos: () => void;
};

/**
 * Making backups, and whether to remind the user to. Shared by the backup
 * panel and the reminder banner.
 */
export const useBackup = (
  visits: VisitEntry[],
  crawl: Crawl | null,
  today: string,
  crawlHistory: CompletedCrawl[] = [],
): UseBackupResult => {
  const [record, setRecord] = useState<BackupRecord>(() => ({
    date: read(lastBackupKey),
    signature: read(lastBackupSignatureKey),
  }));
  const [snoozedUntil, setSnoozedUntil] = useState(() => read(snoozeKey));
  const [includePhotos, setIncludePhotos] = useState(() => read(includePhotosKey) !== 'off');
  const [unreadablePhotos, setUnreadablePhotos] = useState(0);

  const toggleIncludePhotos = (): void =>
    setIncludePhotos((included) => {
      write(includePhotosKey, included ? 'off' : 'on');
      return !included;
    });

  const backUp = async (): Promise<BackupResult> => {
    const { photos, unreadable } = includePhotos ? await collectPhotos(visits) : { photos: {}, unreadable: 0 };
    const saved = await exportBackup(visits, crawl, today, crawlHistory, photos);
    if (saved) {
      // Recorded even with photos left out: those may never be readable
      // again, and the reminder would then never stop. The user is told.
      const signature = visitsSignature(visits);
      write(lastBackupKey, today);
      write(lastBackupSignatureKey, signature);
      setRecord({ date: today, signature });
      setUnreadablePhotos(unreadable);
    }
    return { saved, photoCount: Object.keys(photos).length, unreadablePhotos: unreadable };
  };

  const snooze = (): void => {
    const until = addDays(today, SNOOZE_DAYS);
    write(snoozeKey, until);
    setSnoozedUntil(until);
  };

  return {
    lastBackup: record.date,
    unreadablePhotos,
    clearUnreadablePhotos: (): void => setUnreadablePhotos(0),
    backUp,
    isReminderDue: isBackupReminderDue(visits, record, today, snoozedUntil),
    snooze,
    includePhotos,
    toggleIncludePhotos,
  };
};

export type BackupControls = ReturnType<typeof useBackup>;
