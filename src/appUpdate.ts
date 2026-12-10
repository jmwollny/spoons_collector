/**
 * Telling users of the Android app when there's a newer version on GitHub.
 * An APK installed by hand never updates itself, so without this they'd
 * never know. Releases are tagged with the version, e.g. v1.2 (see
 * RELEASING.md). The browser version is always up to date, so never checks.
 */

const LATEST_RELEASE_URL = 'https://api.github.com/repos/jmwollny/spoons_collector/releases/latest';

export type Release = { version: string; url: string };

/** Compares versions like 1.2 or v1.10.1: above 0 if a is newer than b */
export const compareVersions = (a: string, b: string): number => {
  const parts = (version: string): number[] => version.replace(/^v/i, '').split('.').map((part) => parseInt(part, 10) || 0);
  const [first, second] = [parts(a), parts(b)];
  for (let index = 0; index < Math.max(first.length, second.length); index++) {
    const difference = (first[index] ?? 0) - (second[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

/** The latest release on GitHub; null if there isn't one or GitHub can't be reached */
export const fetchLatestRelease = async (): Promise<Release | null> => {
  try {
    const response = await fetch(LATEST_RELEASE_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!response.ok) return null;
    const release = (await response.json()) as { tag_name?: unknown; html_url?: unknown };
    if (typeof release.tag_name !== 'string' || typeof release.html_url !== 'string') return null;
    return { version: release.tag_name.replace(/^v/i, ''), url: release.html_url };
  } catch {
    return null;
  }
};
