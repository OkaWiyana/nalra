import { Directory, File, Paths } from 'expo-file-system';

const RECEIPTS_DIR_NAME = 'receipts';

function getReceiptsDirectory(): Directory {
  const dir = new Directory(Paths.document, RECEIPTS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/**
 * Memecah nilai kolom `receipt_uri` (string tunggal lama atau JSON array) menjadi array path.
 */
export function parseReceiptUris(
  storedValue: string | null | undefined
): string[] {
  if (!storedValue) {
    return [];
  }
  const trimmed = storedValue.trim();
  if (!trimmed) {
    return [];
  }
  if (trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0
        );
      }
    } catch {
      // Fallback jika bukan JSON valid
    }
  }
  return [trimmed];
}

/**
 * Menggabungkan array path bukti nota agar kompatibel ke kolom `receipt_uri`.
 */
export function serializeReceiptUris(uris: readonly string[]): string | null {
  const clean = uris.map((u) => u.trim()).filter((u) => u.length > 0);
  if (clean.length === 0) {
    return null;
  }
  if (clean.length === 1) {
    return clean[0];
  }
  return JSON.stringify(clean);
}

/**
 * Mengubah nilai `receipt_uri` yang tersimpan di DB (nama file relatif atau URI)
 * menjadi URI lengkap yang bisa dirender oleh komponen `<Image>`.
 */
export function resolveReceiptUri(storedPath: string | null | undefined): string | null {
  if (!storedPath) {
    return null;
  }
  if (storedPath.startsWith('file://') || storedPath.startsWith('content://')) {
    return storedPath;
  }
  const dir = new Directory(Paths.document, RECEIPTS_DIR_NAME);
  const cleanName = storedPath.replace(/^receipts\//, '');
  return new File(dir, cleanName).uri;
}

/**
 * Menyalin gambar bukti transaksi ke penyimpanan permanen aplikasi (`Paths.document/receipts`)
 * dan mengembalikan nama file relatif yang aman untuk disimpan di SQLite.
 */
export async function saveReceiptImage(
  sourceUri: string,
  base64Fallback?: string | null
): Promise<string> {
  const dir = getReceiptsDirectory();
  const extMatch = sourceUri.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/);
  const ext = extMatch?.[1]?.toLowerCase() ?? 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext) ? ext : 'jpg';
  const fileName = `nota_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${safeExt}`;

  const destFile = new File(dir, fileName);

  try {
    const sourceFile = new File(sourceUri);
    await sourceFile.copy(destFile);
    return `${RECEIPTS_DIR_NAME}/${fileName}`;
  } catch (copyError) {
    if (base64Fallback) {
      destFile.create({ overwrite: true });
      await destFile.write(base64Fallback, { encoding: 'base64' });
      return `${RECEIPTS_DIR_NAME}/${fileName}`;
    }
    throw copyError;
  }
}

/**
 * Menghapus file bukti nota (mendukung 1 maupun multi-foto) dari penyimpanan lokal.
 */
export function deleteReceiptImage(storedPath: string | null | undefined): void {
  const uris = parseReceiptUris(storedPath);
  for (const item of uris) {
    try {
      const resolved = resolveReceiptUri(item);
      if (!resolved || !resolved.startsWith('file://')) {
        continue;
      }
      const file = new File(resolved);
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Abaikan jika file sudah terhapus
    }
  }
}

/**
 * Menghapus seluruh folder gambar bukti nota (dipakai saat Reset Semua Data).
 */
export function clearAllReceiptImages(): void {
  try {
    const dir = new Directory(Paths.document, RECEIPTS_DIR_NAME);
    if (dir.exists) {
      dir.delete();
    }
  } catch {
    // Abaikan kegagalan hapus direktori
  }
}

/**
 * Membaca file bukti nota sebagai base64 untuk dibundel ke cadangan `.nalra`.
 */
export async function readReceiptAsBase64(
  storedPath: string | null | undefined
): Promise<{ path: string; base64: string } | null> {
  if (!storedPath) {
    return null;
  }
  try {
    const resolved = resolveReceiptUri(storedPath);
    if (!resolved || !resolved.startsWith('file://')) {
      return null;
    }
    const file = new File(resolved);
    if (!file.exists) {
      return null;
    }
    const base64 = await file.base64();
    if (!base64) {
      return null;
    }
    const cleanName = storedPath.replace(/^receipts\//, '');
    return {
      path: `${RECEIPTS_DIR_NAME}/${cleanName}`,
      base64,
    };
  } catch {
    return null;
  }
}

/**
 * Menulis ulang file bukti nota dari cadangan `.nalra` ke folder permanen aplikasi.
 */
export async function restoreReceiptFromBase64(
  relativePath: string,
  base64: string,
  overwrite = false
): Promise<string> {
  const dir = getReceiptsDirectory();
  const rawName = relativePath.replace(/^receipts\//, '');
  const safeName =
    rawName.replace(/[^a-zA-Z0-9._-]/g, '_') || `nota_${Date.now()}.jpg`;
  const destFile = new File(dir, safeName);

  if (!destFile.exists || overwrite) {
    destFile.create({ overwrite: true });
    await destFile.write(base64, { encoding: 'base64' });
  }

  return `${RECEIPTS_DIR_NAME}/${safeName}`;
}
