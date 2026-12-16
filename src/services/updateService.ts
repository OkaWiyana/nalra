import Constants, { ExecutionEnvironment } from 'expo-constants';
import { DownloadTask, File, Paths } from 'expo-file-system';
import * as FileSystemLegacy from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';
import appConfig from '../../app.json';
import {
  getUpdateCheckMeta,
  setUpdateLastCheckedAt,
} from '../database/queries';

export const GITHUB_REPO_OWNER = 'OkaWiyana';
export const GITHUB_REPO_NAME = 'nalra';
export const GITHUB_RELEASES_URL = `https://github.com/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;
const GITHUB_LATEST_RELEASE_API = `https://api.github.com/repos/${GITHUB_REPO_OWNER}/${GITHUB_REPO_NAME}/releases/latest`;

const AUTO_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 jam
const FLAG_GRANT_READ_URI_PERMISSION = 1;
const FLAG_ACTIVITY_NEW_TASK = 0x10000000;

export type UpdateKind = 'major' | 'minor' | 'patch';

export interface AppReleaseInfo {
  version: string;
  currentVersion: string;
  title: string;
  releaseNotes: string[];
  publishedAt: string | null;
  releaseUrl: string;
  apkDownloadUrl: string | null;
  apkFileName: string | null;
  apkSizeBytes: number | null;
  updateKind: UpdateKind;
}

export type UpdateCheckOutcome =
  | { status: 'available'; release: AppReleaseInfo }
  | { status: 'up_to_date'; currentVersion: string }
  | { status: 'no_releases'; currentVersion: string };

interface GitHubReleaseAsset {
  name?: string;
  browser_download_url?: string;
  size?: number;
}

interface GitHubReleasePayload {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GitHubReleaseAsset[];
}

export function getCurrentAppVersion(): string {
  return appConfig.expo?.version ?? '1.0.0';
}

function parseSemverParts(version: string): [number, number, number] | null {
  const cleaned = version.trim().replace(/^v/i, '').split('-')[0] ?? '';
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(cleaned);
  if (!match) {
    return null;
  }
  return [
    Number.parseInt(match[1] ?? '0', 10),
    Number.parseInt(match[2] ?? '0', 10),
    Number.parseInt(match[3] ?? '0', 10),
  ];
}

export function compareSemver(a: string, b: string): number {
  const pa = parseSemverParts(a);
  const pb = parseSemverParts(b);
  if (!pa || !pb) {
    return a.localeCompare(b);
  }
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) {
      return diff > 0 ? 1 : -1;
    }
  }
  return 0;
}

function detectUpdateKind(latest: string, current: string): UpdateKind {
  const la = parseSemverParts(latest);
  const cur = parseSemverParts(current);
  if (!la || !cur) {
    return 'minor';
  }
  if (la[0] > cur[0]) {
    return 'major';
  }
  if (la[1] > cur[1]) {
    return 'minor';
  }
  return 'patch';
}

function parseReleaseNotes(rawBody: string | undefined): string[] {
  if (!rawBody || !rawBody.trim()) {
    return ['Peningkatan stabilitas, performa, dan kenyamanan penggunaan.'];
  }

  const lines = rawBody
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .filter((line) => !line.startsWith('#'))
    .map((line) =>
      line
        .replace(/^[-*•+]\s+/, '')
        .replace(/^\d+\.\s+/, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim()
    )
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return ['Peningkatan stabilitas, performa, dan kenyamanan penggunaan.'];
  }

  return lines.slice(0, 8);
}

export function formatFileSizeMB(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) {
    return null;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace('.', ',')} MB`;
}

export function canInstallApkDirectly(): boolean {
  return (
    Platform.OS === 'android' &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient
  );
}

async function fetchLatestGitHubRelease(): Promise<GitHubReleasePayload | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(GITHUB_LATEST_RELEASE_API, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `Nalra-Android/${getCurrentAppVersion()}`,
      },
      signal: controller.signal,
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new Error(`Server pembaruan merespons status ${response.status}.`);
    }

    const json = (await response.json()) as GitHubReleasePayload;
    if (json.draft || json.prerelease) {
      return null;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForAppUpdate(): Promise<UpdateCheckOutcome> {
  const currentVersion = getCurrentAppVersion();
  const payload = await fetchLatestGitHubRelease();

  await setUpdateLastCheckedAt(Date.now()).catch(() => undefined);

  if (!payload || !payload.tag_name) {
    return { status: 'no_releases', currentVersion };
  }

  const latestVersion = payload.tag_name.trim().replace(/^v/i, '');
  if (compareSemver(latestVersion, currentVersion) <= 0) {
    return { status: 'up_to_date', currentVersion };
  }

  const apkAsset = payload.assets?.find(
    (asset) =>
      typeof asset.name === 'string' &&
      asset.name.toLowerCase().endsWith('.apk') &&
      typeof asset.browser_download_url === 'string'
  );

  const release: AppReleaseInfo = {
    version: latestVersion,
    currentVersion,
    title: payload.name?.trim() || `Nalra v${latestVersion}`,
    releaseNotes: parseReleaseNotes(payload.body),
    publishedAt: payload.published_at ?? null,
    releaseUrl: payload.html_url?.trim() || GITHUB_RELEASES_URL,
    apkDownloadUrl: apkAsset?.browser_download_url ?? null,
    apkFileName: apkAsset?.name ?? `nalra-v${latestVersion}.apk`,
    apkSizeBytes: typeof apkAsset?.size === 'number' ? apkAsset.size : null,
    updateKind: detectUpdateKind(latestVersion, currentVersion),
  };

  return { status: 'available', release };
}

/**
 * Mengecek pembaruan secara diam-diam saat aplikasi dibuka.
 * Tidak pernah melempar error atau memblokir pengguna saat offline.
 */
export async function checkForStartupUpdate(): Promise<AppReleaseInfo | null> {
  try {
    const meta = await getUpdateCheckMeta();
    if (Date.now() - meta.lastCheckedAt < AUTO_CHECK_INTERVAL_MS) {
      return null;
    }

    const outcome = await checkForAppUpdate();
    if (outcome.status !== 'available') {
      return null;
    }

    if (meta.dismissedVersion === outcome.release.version) {
      return null;
    }

    return outcome.release;
  } catch {
    return null;
  }
}

function cleanupOldApkCache(): void {
  try {
    const entries = Paths.cache.list();
    for (const entry of entries) {
      if (entry instanceof File && entry.name.toLowerCase().endsWith('.apk')) {
        entry.delete();
      }
    }
  } catch {
    // Abaikan gagal pembersihan cache lama
  }
}

export interface ApkDownloadHandle {
  promise: Promise<void>;
  cancel: () => void;
}

export function startApkUpdateDownload(
  release: AppReleaseInfo,
  onProgress: (fraction: number, bytesWritten: number, totalBytes: number) => void
): ApkDownloadHandle {
  if (!release.apkDownloadUrl) {
    return {
      promise: Linking.openURL(release.releaseUrl),
      cancel: () => undefined,
    };
  }

  cleanupOldApkCache();

  const safeName = (release.apkFileName ?? `nalra-v${release.version}.apk`).replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );
  const destination = new File(Paths.cache, safeName);
  if (destination.exists) {
    try {
      destination.delete();
    } catch {
      // Abaikan jika file cache lama terkunci
    }
  }

  const task = new DownloadTask(release.apkDownloadUrl, destination, {
    onProgress: ({ bytesWritten, totalBytes }) => {
      const expectedTotal =
        totalBytes > 0 ? totalBytes : (release.apkSizeBytes ?? 0);
      const fraction =
        expectedTotal > 0 ? Math.min(1, bytesWritten / expectedTotal) : 0;
      onProgress(fraction, bytesWritten, expectedTotal);
    },
  });

  const promise = (async () => {
    const downloadedFile = await task.downloadAsync();
    if (!downloadedFile) {
      throw new Error('Unduhan dibatalkan.');
    }

    const contentUri = await FileSystemLegacy.getContentUriAsync(
      downloadedFile.uri
    );

    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK,
      type: 'application/vnd.android.package-archive',
    });
  })();

  return {
    promise,
    cancel: () => {
      try {
        task.cancel();
      } catch {
        // Ignore cancel errors
      }
    },
  };
}
