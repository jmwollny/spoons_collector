import { useState } from 'react';
import type { VisitEntry } from './types';
import type { Crawl } from './crawl';
import { collectPhotos, exportBackup } from './backup';
import type { CompletedCrawl } from './crawlScore';

// When this device last made a backup, and a fingerprint of the visits it
// held, so the reminder knows whether anything has changed since. Only for
// the reminder, so they live in local storage.
const lastBackupKey = 'spoons-collector-last-backup';
const lastBackupSignatureKey = 'spoons-collector-last-backup-signature';
// "Later" puts the reminder off until this date
const snoozeKey = 'spoons-collector-backup-snoozed-until';
// Whether backups include visits' photos: on unless the user turns it off
const includePhotosKey = 'spoons-collector-backup-photos';

// Remind once the last backup is this old and visits have changed since
export const REMIND_AFTER_DAYS = 30;
// Without any backup yet, remind once there are this many visits
export const REMIND_FIRST_AT_VISITS = 3;
export const SNOOZE_DAYS = 7;

/**
 * A short fingerprint of the visits, which changes if any visit does,
 * including anything a backup keeps (drink, company, notes, photo)
 */
export const visitsSignature = (visits: VisitEntry[]): string => {
  const text = JSON.stringify(
    [...visits]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((visit) => [
        visit.id,
        visit.locationId,
        visit.date,
        visit.rating,
        visit.drink ?? '',
        visit.company ?? '',
        visit.notes ?? '',
        Boolean(visit.hasPhoto),
      ]),
  );
  // FNV-1a: plenty to tell one list of visits from another
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${visits.length}:${(hash >>> 0).toString(16)}`;
};

/** Whole days from one YYYY-MM-DD date to another */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** YYYY-MM-DD a number of days after a date */
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export type BackupRecord = {
  // YYYY-MM-DD, or null if this device has never made a backup
  date: string | null;
  // Fingerprint of the visits backed up; null for backups made before
  // fingerprints were kept
  signature: string | null;
};

/**
 * Whether to remind the user to back up: they have visits that aren't in
 * a backup, and either have never made one (once they have a few visits)
 * or the last one is a month old. Not while "Later" is in force.
 */
export const isBackupReminderDue = (
  visits: VisitEntry[],
  record: BackupRecord,
  today: string,
  snoozedUntil: string | null,
): boolean => {
  if (visits.length === 0) return false;
  if (snoozedUntil && today < snoozedUntil) return false;
  if (record.signature !== null && record.signature === visitsSignature(visits)) return false;
  if (record.date === null) return visits.length >= REMIND_FIRST_AT_VISITS;
  return daysBetween(record.date, today) >= REMIND_AFTER_DAYS;
};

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

  const toggleIncludePhotos = (): void => {
    write(includePhotosKey, includePhotos ? 'off' : 'on');
    setIncludePhotos(!includePhotos);
  };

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
