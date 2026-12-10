import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { Capacitor } from '@capacitor/core';
import { Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { exportBackup } from './backup';
import { visitsSignature } from './backupReminder';
import { useBackup } from './hooks/useBackup';
import { makeCrawl, makeVisit } from './test/fixtures';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn(() => false) } }));
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: vi.fn(), readFile: vi.fn() },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}));
vi.mock('@capacitor/share', () => ({ Share: { share: vi.fn() } }));

const visits = [makeVisit(1, '2026-11-01')];

describe('exportBackup in a browser', () => {
  let saved: { name: string; text: Promise<string> } | null = null;

  beforeEach(() => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
    saved = null;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = { name: '', text: blob.text() };
      return 'blob:backup';
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      if (saved) saved.name = this.download;
    });
  });
  afterEach(() => vi.restoreAllMocks());

  it('downloads a dated file with the visits and crawl', async () => {
    vi.useFakeTimers();
    await expect(exportBackup(visits, makeCrawl(), '2026-11-15')).resolves.toBe(true);
    // The file's address is let go of a little later, not before the
    // download has started
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    vi.useRealTimers();
    expect(saved?.name).toBe('spoons-collector-backup-2026-11-15.json');
    const contents = JSON.parse(await saved!.text);
    expect(contents).toMatchObject({ app: 'spoons_collector', version: 4, visits, crawl: { id: 'crawl-1' }, crawlHistory: [], photos: {} });
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:backup');
  });
});

describe('exportBackup in the Android app', () => {
  beforeEach(() => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: 'file:///cache/backup.json' });
    vi.mocked(Share.share).mockReset();
  });

  it('writes the file and offers it in the share sheet', async () => {
    vi.mocked(Share.share).mockResolvedValue({});
    await expect(exportBackup(visits, null, '2026-11-15')).resolves.toBe(true);
    expect(Filesystem.writeFile).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'spoons-collector-backup-2026-11-15.json', directory: 'CACHE' }),
    );
    expect(Share.share).toHaveBeenCalledWith(expect.objectContaining({ files: ['file:///cache/backup.json'] }));
  });

  it('reports a closed share sheet as not saved', async () => {
    vi.mocked(Share.share).mockRejectedValue(new Error('Share canceled'));
    await expect(exportBackup(visits, null, '2026-11-15')).resolves.toBe(false);
  });

  it('passes on other failures', async () => {
    vi.mocked(Share.share).mockRejectedValue(new Error('No apps to share with'));
    await expect(exportBackup(visits, null, '2026-11-15')).rejects.toThrow('No apps to share with');
  });

  it('treats an aborted share as closed, like other sharing', async () => {
    vi.mocked(Share.share).mockRejectedValue(new DOMException('The share was aborted', 'AbortError'));
    await expect(exportBackup(visits, null, '2026-11-15')).resolves.toBe(false);
  });
});

describe('useBackup', () => {
  beforeEach(() => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    vi.mocked(Filesystem.writeFile).mockResolvedValue({ uri: 'file:///cache/backup.json' });
    vi.mocked(Share.share).mockReset().mockResolvedValue({});
  });

  const threeVisits = [makeVisit(1, '2026-09-01'), makeVisit(2, '2026-10-01'), makeVisit(3, '2026-11-01')];

  it('reminds a user with visits and no backup', () => {
    const { result } = renderHook(() => useBackup(threeVisits, null, '2026-11-15'));
    expect(result.current.lastBackup).toBeNull();
    expect(result.current.isReminderDue).toBe(true);
  });

  it('backing up records it and stops the reminder', async () => {
    const { result } = renderHook(() => useBackup(threeVisits, null, '2026-11-15'));
    await act(async () => {
      await result.current.backUp();
    });
    expect(result.current.lastBackup).toBe('2026-11-15');
    expect(result.current.isReminderDue).toBe(false);
    expect(window.localStorage.getItem('spoons-collector-last-backup-signature')).toBe(
      visitsSignature(threeVisits),
    );
  });

  it("doesn't record a backup the user didn't save", async () => {
    vi.mocked(Share.share).mockRejectedValue(new Error('cancelled'));
    const { result } = renderHook(() => useBackup(threeVisits, null, '2026-11-15'));
    await act(async () => {
      expect((await result.current.backUp()).saved).toBe(false);
    });
    expect(result.current.lastBackup).toBeNull();
  });

  const backedUp = () => JSON.parse(vi.mocked(Filesystem.writeFile).mock.lastCall![0].data as string);

  it("includes visits' photos, unless the user turns that off", async () => {
    vi.mocked(Filesystem.writeFile).mockClear();
    vi.mocked(Filesystem.readFile).mockResolvedValue({ data: 'anBlZw==' });
    const withPhoto = [makeVisit(1, '2026-11-01', { hasPhoto: true }), makeVisit(2, '2026-11-02')];
    const { result } = renderHook(() => useBackup(withPhoto, null, '2026-11-15'));
    expect(result.current.includePhotos).toBe(true);
    await act(async () => {
      await result.current.backUp();
    });
    expect(backedUp().photos).toEqual({ [withPhoto[0].id]: 'anBlZw==' });

    act(() => result.current.toggleIncludePhotos());
    expect(result.current.includePhotos).toBe(false);
    expect(window.localStorage.getItem('spoons-collector-backup-photos')).toBe('off');
    await act(async () => {
      await result.current.backUp();
    });
    expect(backedUp().photos).toEqual({});
    window.localStorage.removeItem('spoons-collector-backup-photos');
  });

  it("counts photos it couldn't read, which aren't in the backup, until told it's seen", async () => {
    vi.mocked(Filesystem.readFile).mockImplementation(async ({ path }) => {
      if (path.includes('broken')) throw new Error('File does not exist');
      return { data: 'anBlZw==' };
    });
    const withPhotos = [
      makeVisit(1, '2026-11-01', { hasPhoto: true }),
      makeVisit(2, '2026-11-02', { id: 'broken', hasPhoto: true }),
    ];
    const { result } = renderHook(() => useBackup(withPhotos, null, '2026-11-15'));
    await act(async () => {
      expect(await result.current.backUp()).toEqual({ saved: true, photoCount: 1, unreadablePhotos: 1 });
    });
    expect(Object.keys(backedUp().photos)).toEqual([withPhotos[0].id]);
    expect(result.current.unreadablePhotos).toBe(1);
    act(() => result.current.clearUnreadablePhotos());
    expect(result.current.unreadablePhotos).toBe(0);
  });

  it('Later puts the reminder off for a week', () => {
    const { result } = renderHook(() => useBackup(threeVisits, null, '2026-11-15'));
    act(() => result.current.snooze());
    expect(result.current.isReminderDue).toBe(false);
    expect(window.localStorage.getItem('spoons-collector-backup-snoozed-until')).toBe('2026-11-22');
  });

  it('reads an earlier backup from this device', () => {
    window.localStorage.setItem('spoons-collector-last-backup', '2026-11-10');
    window.localStorage.setItem('spoons-collector-last-backup-signature', visitsSignature(threeVisits));
    const { result } = renderHook(() => useBackup(threeVisits, null, '2026-11-15'));
    expect(result.current.lastBackup).toBe('2026-11-10');
    expect(result.current.isReminderDue).toBe(false);
  });
});
