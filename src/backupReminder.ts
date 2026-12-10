import type { VisitEntry } from './types';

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
