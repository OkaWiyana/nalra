import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import { getDatabase } from './db';
import type { TransactionWithDetails } from '../types/finance';
import { roundCurrency } from '../utils/currency';
import { formatTime, toDateStr } from '../utils/date';

const BACKUP_FILE_PREFIX = 'nalra-backup-';
const CSV_FILE_PREFIX = 'nalra-laporan-';

function cleanupOldExportFiles(prefix: string, extension: string): void {
  try {
    const entries = Paths.cache.list();
    for (const entry of entries) {
      if (
        entry instanceof File &&
        entry.name.startsWith(prefix) &&
        entry.name.endsWith(extension)
      ) {
        try {
          entry.delete();
        } catch {
          // Abaikan file cache yang sedang terkunci
        }
      }
    }
  } catch {
    // Abaikan kegagalan enumerasi cache
  }
}

async function ensureSharingAvailable(): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }
}

function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (
    str.includes(',') ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r')
  ) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function mapTransactionTypeLabel(type: TransactionWithDetails['type']): string {
  switch (type) {
    case 'income':
      return 'Pemasukan';
    case 'expense':
      return 'Pengeluaran';
    case 'transfer':
      return 'Transfer';
  }
}

/**
 * Membuat salinan database SQLite yang konsisten di cache dan membuka menu Share.
 */
export async function exportDatabaseBackup(): Promise<string> {
  await ensureSharingAvailable();
  cleanupOldExportFiles(BACKUP_FILE_PREFIX, '.db');

  const sourceDb = await getDatabase();
  const dateStamp = toDateStr(new Date());
  const fileName = `${BACKUP_FILE_PREFIX}${dateStamp}.db`;
  const destFile = new File(Paths.cache, fileName);

  if (destFile.exists) {
    destFile.delete();
  }

  const destDb = await SQLite.openDatabaseAsync(
    fileName,
    { useNewConnection: true },
    Paths.cache.uri
  );

  try {
    await destDb.execAsync('PRAGMA journal_mode = DELETE;');
    await SQLite.backupDatabaseAsync({
      sourceDatabase: sourceDb,
      destDatabase: destDb,
    });
  } finally {
    await destDb.closeAsync().catch(() => undefined);
  }

  await Sharing.shareAsync(destFile.uri, {
    mimeType: 'application/x-sqlite3',
    dialogTitle: 'Cadangkan Database Nalra (.db)',
  });

  return destFile.uri;
}

/**
 * Mengekspor seluruh riwayat transaksi ke file CSV (UTF-8 BOM) dan membuka menu Share.
 */
export async function exportTransactionsCsv(): Promise<{
  uri: string;
  rowCount: number;
}> {
  await ensureSharingAvailable();

  const db = await getDatabase();
  const rows = await db.getAllAsync<TransactionWithDetails>(
    `SELECT
       t.id,
       t.external_uid,
       t.type,
       t.account_id,
       t.to_account_id,
       t.category_id,
       t.amount,
       t.title,
       t.note,
       t.mindful_tag,
       t.date_str,
       t.timestamp,
       t.created_at,
       a.name AS account_name,
       ta.name AS to_account_name,
       c.name AS category_name,
       c.icon AS category_icon,
       pc.name AS parent_category_name
     FROM transactions t
     INNER JOIN accounts a ON a.id = t.account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN categories pc ON pc.id = c.parent_id
     ORDER BY t.date_str DESC, t.timestamp DESC, t.id DESC;`
  );

  if (rows.length === 0) {
    throw new Error('Belum ada data transaksi untuk diekspor ke CSV.');
  }

  cleanupOldExportFiles(CSV_FILE_PREFIX, '.csv');

  const header = [
    'Tanggal',
    'Waktu',
    'Tipe',
    'Aset',
    'Aset Tujuan',
    'Kategori Induk',
    'Sub-Kategori',
    'Judul',
    'Nominal (IDR)',
    'Tag Kesadaran',
    'Catatan',
  ].join(',');

  const lines = rows.map((tx) => {
    const parentCat =
      tx.type === 'transfer'
        ? ''
        : (tx.parent_category_name ?? tx.category_name ?? '');
    const subCat =
      tx.type === 'transfer' || !tx.parent_category_name
        ? ''
        : (tx.category_name ?? '');
    const mindfulLabel =
      tx.mindful_tag === 'need'
        ? 'Kebutuhan'
        : tx.mindful_tag === 'want'
          ? 'Keinginan'
          : '';

    return [
      escapeCsvField(tx.date_str),
      escapeCsvField(formatTime(tx.timestamp)),
      escapeCsvField(mapTransactionTypeLabel(tx.type)),
      escapeCsvField(tx.account_name),
      escapeCsvField(tx.to_account_name),
      escapeCsvField(parentCat),
      escapeCsvField(subCat),
      escapeCsvField(tx.title),
      escapeCsvField(roundCurrency(tx.amount)),
      escapeCsvField(mindfulLabel),
      escapeCsvField(tx.note),
    ].join(',');
  });

  // UTF-8 BOM agar Excel membaca karakter UTF-8 dengan benar
  const csvContent = `\uFEFF${[header, ...lines].join('\r\n')}`;
  const dateStamp = toDateStr(new Date());
  const fileName = `${CSV_FILE_PREFIX}${dateStamp}.csv`;
  const csvFile = new File(Paths.cache, fileName);

  if (csvFile.exists) {
    csvFile.delete();
  }
  csvFile.create({ overwrite: true });
  await csvFile.write(csvContent);

  await Sharing.shareAsync(csvFile.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Ekspor Laporan Transaksi Nalra (.csv)',
    UTI: 'public.comma-separated-values-text',
  });

  return { uri: csvFile.uri, rowCount: rows.length };
}
