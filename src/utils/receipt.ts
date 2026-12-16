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
 * Menghapus file bukti nota dari penyimpanan lokal jika ada.
 */
export function deleteReceiptImage(storedPath: string | null | undefined): void {
  if (!storedPath) {
    return;
  }
  try {
    const resolved = resolveReceiptUri(storedPath);
    if (!resolved || !resolved.startsWith('file://')) {
      return;
    }
    const file = new File(resolved);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Abaikan jika file sudah terhapus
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
