import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as SQLite from 'expo-sqlite';
import appConfig from '../../app.json';
import { ensureAllExternalUids, getDatabase } from './db';
import type {
  Account,
  AccountGroup,
  Category,
  NalraBackupPackage,
  NalraBackupReceiptAsset,
  NalraRestoreMode,
  NalraRestoreSummary,
  Transaction,
  TransactionWithDetails,
} from '../types/finance';
import { roundCurrency } from '../utils/currency';
import { formatTime, toDateStr } from '../utils/date';
import {
  parseReceiptUris,
  readReceiptAsBase64,
  resolveReceiptUri,
  restoreReceiptFromBase64,
  serializeReceiptUris,
} from '../utils/receipt';

const BACKUP_FILE_PREFIX = 'nalra-backup-';
const CSV_FILE_PREFIX = 'nalra-laporan-';
const TEMP_RESTORE_DB_NAME = 'nalra_restore_temp.db';
const NALRA_BACKUP_FORMAT = 'nalra-backup';
const NALRA_BACKUP_SCHEMA_VERSION = 1;

export interface PreparedNalraBackup {
  sourceFormat: 'nalra' | 'db';
  exportedAt: number | null;
  appVersion: string | null;
  groupCount: number;
  accountCount: number;
  categoryCount: number;
  transactionCount: number;
  receiptCount: number;
  pkg: NalraBackupPackage;
}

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

/**
 * Mengekspor seluruh cadangan lengkap Nalra (data + pengaturan + foto bukti nota) ke file `.nalra`.
 */
export async function exportNalraBackup(): Promise<{
  uri: string;
  transactionCount: number;
  receiptCount: number;
}> {
  await ensureSharingAvailable();
  cleanupOldExportFiles(BACKUP_FILE_PREFIX, '.nalra');

  const db = await getDatabase();
  await ensureAllExternalUids(db);

  const [accountGroups, accounts, categories, transactions, appSettings] =
    await Promise.all([
      db.getAllAsync<AccountGroup>(
        'SELECT id, name, type, order_seq, external_uid FROM account_groups ORDER BY order_seq ASC, id ASC;'
      ),
      db.getAllAsync<Account>(
        'SELECT id, group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid FROM accounts ORDER BY order_seq ASC, id ASC;'
      ),
      db.getAllAsync<Category>(
        'SELECT id, parent_id, name, type, icon, order_seq, is_deleted, COALESCE(sub_enabled, 0) AS sub_enabled, external_uid FROM categories ORDER BY order_seq ASC, id ASC;'
      ),
      db.getAllAsync<Transaction>(
        'SELECT id, external_uid, type, account_id, to_account_id, category_id, amount, title, note, mindful_tag, receipt_uri, date_str, timestamp, created_at FROM transactions ORDER BY id ASC;'
      ),
      db.getAllAsync<{ key: string; value: string }>(
        "SELECT key, value FROM app_settings WHERE key != 'device_install_id';"
      ),
    ]);

  const uniqueReceiptPaths = new Set<string>();
  for (const tx of transactions) {
    for (const path of parseReceiptUris(tx.receipt_uri)) {
      uniqueReceiptPaths.add(path);
    }
  }

  const receipts: NalraBackupReceiptAsset[] = [];
  for (const storedPath of uniqueReceiptPaths) {
    const asset = await readReceiptAsBase64(storedPath);
    if (asset) {
      receipts.push(asset);
    }
  }

  const pkg: NalraBackupPackage = {
    format: NALRA_BACKUP_FORMAT,
    schemaVersion: NALRA_BACKUP_SCHEMA_VERSION,
    appVersion: appConfig.expo?.version ?? '1.0.0',
    exportedAt: Date.now(),
    data: {
      accountGroups,
      accounts,
      categories,
      transactions,
      appSettings,
    },
    receipts,
  };

  const dateStamp = toDateStr(new Date());
  const fileName = `${BACKUP_FILE_PREFIX}${dateStamp}.nalra`;
  const outFile = new File(Paths.cache, fileName);

  if (outFile.exists) {
    outFile.delete();
  }
  outFile.create({ overwrite: true });
  await outFile.write(JSON.stringify(pkg));

  await Sharing.shareAsync(outFile.uri, {
    mimeType: 'application/json',
    dialogTitle: 'Buat Cadangan Lengkap Nalra (.nalra)',
  });

  return {
    uri: outFile.uri,
    transactionCount: transactions.length,
    receiptCount: receipts.length,
  };
}

function hasSqliteHeader(bytes: Uint8Array): boolean {
  const magic = 'SQLite format 3';
  if (bytes.length < magic.length) {
    return false;
  }
  for (let i = 0; i < magic.length; i++) {
    if (bytes[i] !== magic.charCodeAt(i)) {
      return false;
    }
  }
  return true;
}

async function getDbTableNames(db: SQLite.SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table';"
  );
  return new Set(rows.map((r) => r.name));
}

async function getDbTableCols(
  db: SQLite.SQLiteDatabase,
  tableName: string
): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${tableName});`
  );
  return new Set(rows.map((r) => r.name));
}

async function readPickedUriBytes(sourceUri: string): Promise<Uint8Array> {
  try {
    const file = new File(sourceUri);
    return await file.bytes();
  } catch (fileErr) {
    try {
      const response = await fetch(sourceUri);
      const buffer = await response.arrayBuffer();
      return new Uint8Array(buffer);
    } catch {
      throw fileErr;
    }
  }
}

async function readPickedUriText(
  sourceUri: string,
  bytes: Uint8Array
): Promise<string> {
  try {
    const file = new File(sourceUri);
    return await file.text();
  } catch {
    try {
      const response = await fetch(sourceUri);
      return await response.text();
    } catch {
      if (typeof TextDecoder !== 'undefined') {
        return new TextDecoder('utf-8').decode(bytes);
      }
      let out = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        out += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return out;
    }
  }
}

async function readNalraPackageFromSqlite(
  bytes: Uint8Array
): Promise<NalraBackupPackage> {
  const tempFile = new File(Paths.cache, TEMP_RESTORE_DB_NAME);
  let tempDb: SQLite.SQLiteDatabase | null = null;

  try {
    if (tempFile.exists) {
      tempFile.delete();
    }
    tempFile.create({ overwrite: true });
    await tempFile.write(bytes);

    tempDb = await SQLite.openDatabaseAsync(
      TEMP_RESTORE_DB_NAME,
      { useNewConnection: true },
      Paths.cache.uri
    );

    const tables = await getDbTableNames(tempDb);
    const hasNalraCore =
      tables.has('account_groups') &&
      tables.has('accounts') &&
      tables.has('categories') &&
      tables.has('transactions');

    if (!hasNalraCore) {
      if (tables.has('INOUTCOME') && tables.has('ASSETS')) {
        throw new Error(
          'File ini adalah backup Realbyte Money Manager (.mmbak). Gunakan menu "Impor dari Money Manager (.mmbak)" di bawah.'
        );
      }
      throw new Error('File database bukan cadangan Nalra yang valid.');
    }

    const catCols = await getDbTableCols(tempDb, 'categories');
    const txCols = await getDbTableCols(tempDb, 'transactions');

    const subEnabledExpr = catCols.has('sub_enabled')
      ? 'COALESCE(sub_enabled, 0)'
      : '0';
    const receiptExpr = txCols.has('receipt_uri') ? 'receipt_uri' : 'NULL';

    const dbTag = `db${Date.now().toString(36)}`;

    const rawGroups = await tempDb.getAllAsync<AccountGroup>(
      'SELECT id, name, type, order_seq, external_uid FROM account_groups ORDER BY order_seq ASC, id ASC;'
    );
    const rawAccounts = await tempDb.getAllAsync<Account>(
      'SELECT id, group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid FROM accounts ORDER BY order_seq ASC, id ASC;'
    );
    const rawCategories = await tempDb.getAllAsync<Category>(
      `SELECT id, parent_id, name, type, icon, order_seq, is_deleted, ${subEnabledExpr} AS sub_enabled, external_uid FROM categories ORDER BY order_seq ASC, id ASC;`
    );
    const rawTransactions = await tempDb.getAllAsync<Transaction>(
      `SELECT id, external_uid, type, account_id, to_account_id, category_id, amount, title, note, mindful_tag, ${receiptExpr} AS receipt_uri, date_str, timestamp, created_at FROM transactions ORDER BY id ASC;`
    );

    const appSettings = tables.has('app_settings')
      ? await tempDb.getAllAsync<{ key: string; value: string }>(
          "SELECT key, value FROM app_settings WHERE key != 'device_install_id';"
        )
      : [];

    const accountGroups = rawGroups.map((g) => ({
      ...g,
      external_uid: g.external_uid || `nalra:${dbTag}:grp:${g.id}`,
    }));
    const accounts = rawAccounts.map((a) => ({
      ...a,
      external_uid: a.external_uid || `nalra:${dbTag}:acc:${a.id}`,
    }));
    const categories = rawCategories.map((c) => ({
      ...c,
      external_uid: c.external_uid || `nalra:${dbTag}:cat:${c.id}`,
    }));
    const transactions = rawTransactions.map((t) => ({
      ...t,
      external_uid: t.external_uid || `nalra:${dbTag}:tx:${t.id}`,
    }));

    return {
      format: NALRA_BACKUP_FORMAT,
      schemaVersion: NALRA_BACKUP_SCHEMA_VERSION,
      appVersion: appConfig.expo?.version ?? '1.0.0',
      exportedAt: Date.now(),
      data: {
        accountGroups,
        accounts,
        categories,
        transactions,
        appSettings,
      },
      receipts: [],
    };
  } finally {
    await tempDb?.closeAsync().catch(() => undefined);
    if (tempFile.exists) {
      try {
        tempFile.delete();
      } catch {
        // Abaikan file cache yang masih terkunci
      }
    }
  }
}

/**
 * Memeriksa dan membaca metadata file cadangan `.nalra` maupun `.db` sebelum dipulihkan.
 */
export async function inspectNalraBackupFile(
  sourceUri: string
): Promise<PreparedNalraBackup> {
  if (!sourceUri) {
    throw new Error('File cadangan tidak valid.');
  }

  const bytes = await readPickedUriBytes(sourceUri);

  if (hasSqliteHeader(bytes)) {
    const pkg = await readNalraPackageFromSqlite(bytes);
    return {
      sourceFormat: 'db',
      exportedAt: null,
      appVersion: null,
      groupCount: pkg.data.accountGroups.length,
      accountCount: pkg.data.accounts.length,
      categoryCount: pkg.data.categories.length,
      transactionCount: pkg.data.transactions.length,
      receiptCount: 0,
      pkg,
    };
  }

  let parsed: unknown;
  try {
    const rawText = await readPickedUriText(sourceUri, bytes);
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Format file tidak dikenali. Pilih file cadangan Nalra (.nalra atau .db).'
    );
  }

  const candidate = parsed as Partial<NalraBackupPackage> | null;
  if (
    !candidate ||
    candidate.format !== NALRA_BACKUP_FORMAT ||
    !candidate.data ||
    !Array.isArray(candidate.data.accountGroups) ||
    !Array.isArray(candidate.data.accounts) ||
    !Array.isArray(candidate.data.categories) ||
    !Array.isArray(candidate.data.transactions)
  ) {
    throw new Error(
      'File ini bukan paket cadangan Nalra (.nalra) yang valid.'
    );
  }

  const normalizedPkg: NalraBackupPackage = {
    format: NALRA_BACKUP_FORMAT,
    schemaVersion: candidate.schemaVersion ?? 1,
    appVersion: candidate.appVersion ?? '1.0.0',
    exportedAt: candidate.exportedAt ?? Date.now(),
    data: {
      accountGroups: candidate.data.accountGroups,
      accounts: candidate.data.accounts,
      categories: candidate.data.categories,
      transactions: candidate.data.transactions,
      appSettings: Array.isArray(candidate.data.appSettings)
        ? candidate.data.appSettings
        : [],
    },
    receipts: Array.isArray(candidate.receipts) ? candidate.receipts : [],
  };

  return {
    sourceFormat: 'nalra',
    exportedAt: normalizedPkg.exportedAt,
    appVersion: normalizedPkg.appVersion,
    groupCount: normalizedPkg.data.accountGroups.length,
    accountCount: normalizedPkg.data.accounts.length,
    categoryCount: normalizedPkg.data.categories.length,
    transactionCount: normalizedPkg.data.transactions.length,
    receiptCount: normalizedPkg.receipts.length,
    pkg: normalizedPkg,
  };
}

async function adjustAccountBalance(
  db: SQLite.SQLiteDatabase,
  accountId: number,
  delta: number
): Promise<void> {
  if (delta === 0) {
    return;
  }
  await db.runAsync(
    'UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ?;',
    roundCurrency(delta),
    accountId
  );
}

function cleanupUnreferencedReceipts(keepPaths: Set<string>): void {
  try {
    const dir = new Directory(Paths.document, 'receipts');
    if (!dir.exists) {
      return;
    }
    const keepNames = new Set<string>();
    for (const p of keepPaths) {
      keepNames.add(p.replace(/^receipts\//, ''));
    }
    for (const entry of dir.list()) {
      if (entry instanceof File && !keepNames.has(entry.name)) {
        try {
          entry.delete();
        } catch {
          // Abaikan file yang sedang dipakai
        }
      }
    }
  } catch {
    // Abaikan kegagalan cleanup direktori
  }
}

/**
 * Memulihkan atau menggabungkan file cadangan Nalra (`.nalra` atau `.db`) ke database lokal secara atomik.
 */
export async function restoreNalraBackup(
  prepared: PreparedNalraBackup,
  mode: NalraRestoreMode
): Promise<NalraRestoreSummary> {
  const db = await getDatabase();
  const { pkg } = prepared;

  const receiptPathMap = new Map<string, string>();
  let receiptsRestored = 0;

  for (const asset of pkg.receipts) {
    if (!asset.path || !asset.base64) {
      continue;
    }
    const savedPath = await restoreReceiptFromBase64(
      asset.path,
      asset.base64,
      mode === 'replace'
    );
    receiptPathMap.set(asset.path, savedPath);
    receiptsRestored += 1;
  }

  const summary: NalraRestoreSummary = {
    mode,
    sourceFormat: prepared.sourceFormat,
    groupsImported: 0,
    accountsImported: 0,
    categoriesImported: 0,
    transactionsImported: 0,
    transactionsSkipped: 0,
    receiptsRestored,
  };

  const resolveSingleRestoredReceipt = (
    rawUri: string
  ): string | null => {
    if (receiptPathMap.has(rawUri)) {
      return receiptPathMap.get(rawUri) ?? null;
    }
    if (prepared.sourceFormat === 'nalra') {
      const normalizedKey = rawUri.startsWith('receipts/')
        ? rawUri
        : `receipts/${rawUri}`;
      if (receiptPathMap.has(normalizedKey)) {
        return receiptPathMap.get(normalizedKey) ?? null;
      }
      // Jika file foto memang tidak dibundel di backup, jangan simpan path rusak
      const localResolved = resolveReceiptUri(rawUri);
      if (localResolved && localResolved.startsWith('file://')) {
        const localFile = new File(localResolved);
        if (localFile.exists) {
          return rawUri;
        }
      }
      return null;
    }
    return null;
  };

  const resolveRestoredReceipt = (
    rawUri: string | null | undefined
  ): string | null => {
    const items = parseReceiptUris(rawUri);
    if (items.length === 0) {
      return null;
    }
    const resolvedItems = items
      .map((item) => resolveSingleRestoredReceipt(item))
      .filter((item): item is string => Boolean(item));
    return serializeReceiptUris(resolvedItems);
  };

  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      const localDeviceRow = await db.getFirstAsync<{ value: string }>(
        "SELECT value FROM app_settings WHERE key = 'device_install_id';"
      );

      await db.execAsync(`
        DELETE FROM transactions;
        DELETE FROM budgets;
        DELETE FROM accounts;
        DELETE FROM categories;
        DELETE FROM account_groups;
        DELETE FROM app_settings;
      `);

      for (const setting of pkg.data.appSettings) {
        if (!setting.key || setting.key === 'device_install_id') {
          continue;
        }
        await db.runAsync(
          `INSERT INTO app_settings (key, value)
           VALUES (?, ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
          setting.key,
          setting.value
        );
      }

      if (localDeviceRow?.value) {
        await db.runAsync(
          `INSERT INTO app_settings (key, value)
           VALUES ('device_install_id', ?)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
          localDeviceRow.value
        );
      }

      const groupIdMap = new Map<number, number>();
      for (const g of pkg.data.accountGroups) {
        const res = await db.runAsync(
          `INSERT INTO account_groups (name, type, order_seq, external_uid)
           VALUES (?, ?, ?, ?);`,
          g.name,
          g.type,
          g.order_seq,
          g.external_uid || `nalra:restored:grp:${g.id}`
        );
        groupIdMap.set(g.id, res.lastInsertRowId);
        summary.groupsImported += 1;
      }

      const accountIdMap = new Map<number, number>();
      for (const acc of pkg.data.accounts) {
        const targetGroupId = groupIdMap.get(acc.group_id);
        if (!targetGroupId) {
          continue;
        }
        const res = await db.runAsync(
          `INSERT INTO accounts (
             group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          targetGroupId,
          acc.name,
          roundCurrency(acc.balance),
          roundCurrency(acc.initial_balance),
          acc.currency || 'IDR',
          acc.note ?? null,
          acc.order_seq,
          acc.is_archived ? 1 : 0,
          acc.external_uid || `nalra:restored:acc:${acc.id}`
        );
        accountIdMap.set(acc.id, res.lastInsertRowId);
        summary.accountsImported += 1;
      }

      const categoryIdMap = new Map<number, number>();
      const parentCats = pkg.data.categories.filter((c) => c.parent_id === null);
      const childCats = pkg.data.categories.filter((c) => c.parent_id !== null);

      for (const cat of parentCats) {
        const res = await db.runAsync(
          `INSERT INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, sub_enabled, external_uid
           )
           VALUES (NULL, ?, ?, ?, ?, ?, ?, ?);`,
          cat.name,
          cat.type,
          cat.icon || 'Tag',
          cat.order_seq,
          cat.is_deleted ? 1 : 0,
          cat.sub_enabled ? 1 : 0,
          cat.external_uid || `nalra:restored:cat:${cat.id}`
        );
        categoryIdMap.set(cat.id, res.lastInsertRowId);
        summary.categoriesImported += 1;
      }

      for (const cat of childCats) {
        const mappedParentId =
          cat.parent_id !== null ? (categoryIdMap.get(cat.parent_id) ?? null) : null;
        const res = await db.runAsync(
          `INSERT INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, sub_enabled, external_uid
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          mappedParentId,
          cat.name,
          cat.type,
          cat.icon || 'Tag',
          cat.order_seq,
          cat.is_deleted ? 1 : 0,
          cat.sub_enabled ? 1 : 0,
          cat.external_uid || `nalra:restored:cat:${cat.id}`
        );
        categoryIdMap.set(cat.id, res.lastInsertRowId);
        summary.categoriesImported += 1;
      }

      for (const tx of pkg.data.transactions) {
        const mappedAccountId = accountIdMap.get(tx.account_id);
        if (!mappedAccountId) {
          summary.transactionsSkipped += 1;
          continue;
        }
        const mappedToAccountId =
          tx.to_account_id !== null
            ? (accountIdMap.get(tx.to_account_id) ?? null)
            : null;
        if (tx.type === 'transfer' && !mappedToAccountId) {
          summary.transactionsSkipped += 1;
          continue;
        }

        const mappedCategoryId =
          tx.category_id !== null
            ? (categoryIdMap.get(tx.category_id) ?? null)
            : null;

        await db.runAsync(
          `INSERT INTO transactions (
             external_uid, type, account_id, to_account_id, category_id,
             amount, title, note, mindful_tag, receipt_uri, date_str, timestamp, created_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          tx.external_uid || `nalra:restored:tx:${tx.id}`,
          tx.type,
          mappedAccountId,
          mappedToAccountId,
          mappedCategoryId,
          roundCurrency(tx.amount),
          tx.title ?? null,
          tx.note ?? null,
          tx.mindful_tag ?? null,
          resolveRestoredReceipt(tx.receipt_uri),
          tx.date_str,
          tx.timestamp,
          tx.created_at
        );
        summary.transactionsImported += 1;
      }
      return;
    }

    // MODE MERGE (Gabung & Sinkron tanpa duplikat)
    await ensureAllExternalUids(db);

    const existingGroups = await db.getAllAsync<AccountGroup>(
      'SELECT id, name, type, order_seq, external_uid FROM account_groups;'
    );
    const existingAccounts = await db.getAllAsync<Account>(
      'SELECT id, group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid FROM accounts;'
    );
    const existingCategories = await db.getAllAsync<Category>(
      'SELECT id, parent_id, name, type, icon, order_seq, is_deleted, COALESCE(sub_enabled, 0) AS sub_enabled, external_uid FROM categories;'
    );
    const existingTxRows = await db.getAllAsync<{ external_uid: string | null }>(
      'SELECT external_uid FROM transactions WHERE external_uid IS NOT NULL;'
    );

    const groupByUid = new Map<string, number>();
    const groupByNameType = new Map<string, number>();
    for (const g of existingGroups) {
      if (g.external_uid) {
        groupByUid.set(g.external_uid, g.id);
      }
      groupByNameType.set(`${g.type}:${g.name.trim().toLowerCase()}`, g.id);
    }

    const groupIdMap = new Map<number, number>();
    for (const g of pkg.data.accountGroups) {
      const uid = g.external_uid?.trim() || '';
      const nameKey = `${g.type}:${g.name.trim().toLowerCase()}`;
      const existingId =
        (uid ? groupByUid.get(uid) : undefined) ?? groupByNameType.get(nameKey);

      if (existingId) {
        groupIdMap.set(g.id, existingId);
      } else {
        const newUid = uid || `nalra:merge:grp:${Date.now().toString(36)}-${g.id}`;
        const res = await db.runAsync(
          `INSERT INTO account_groups (name, type, order_seq, external_uid)
           VALUES (?, ?, ?, ?);`,
          g.name,
          g.type,
          g.order_seq,
          newUid
        );
        const insertedId = res.lastInsertRowId;
        groupIdMap.set(g.id, insertedId);
        groupByUid.set(newUid, insertedId);
        groupByNameType.set(nameKey, insertedId);
        summary.groupsImported += 1;
      }
    }

    const accountByUid = new Map<string, number>();
    for (const a of existingAccounts) {
      if (a.external_uid) {
        accountByUid.set(a.external_uid, a.id);
      }
    }

    const accountIdMap = new Map<number, number>();
    const newlyCreatedAccountIds = new Set<number>();
    for (const acc of pkg.data.accounts) {
      const targetGroupId = groupIdMap.get(acc.group_id);
      if (!targetGroupId) {
        continue;
      }

      const uid = acc.external_uid?.trim() || '';
      const existingId = uid ? accountByUid.get(uid) : undefined;

      if (existingId) {
        accountIdMap.set(acc.id, existingId);
      } else {
        const newUid = uid || `nalra:merge:acc:${Date.now().toString(36)}-${acc.id}`;
        const res = await db.runAsync(
          `INSERT INTO accounts (
             group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          targetGroupId,
          acc.name,
          roundCurrency(acc.balance),
          roundCurrency(acc.initial_balance),
          acc.currency || 'IDR',
          acc.note ?? null,
          acc.order_seq,
          acc.is_archived ? 1 : 0,
          newUid
        );
        const insertedId = res.lastInsertRowId;
        accountIdMap.set(acc.id, insertedId);
        accountByUid.set(newUid, insertedId);
        newlyCreatedAccountIds.add(insertedId);
        summary.accountsImported += 1;
      }
    }

    const catByUid = new Map<string, number>();
    const mainCatByKey = new Map<string, number>();
    const subCatByKey = new Map<string, number>();
    for (const c of existingCategories) {
      if (c.external_uid) {
        catByUid.set(c.external_uid, c.id);
      }
      if (c.parent_id === null) {
        mainCatByKey.set(`${c.type}:${c.name.trim().toLowerCase()}`, c.id);
      } else {
        subCatByKey.set(
          `${c.parent_id}:${c.type}:${c.name.trim().toLowerCase()}`,
          c.id
        );
      }
    }

    const catIdMap = new Map<number, number>();
    const parentCats = pkg.data.categories.filter((c) => c.parent_id === null);
    const childCats = pkg.data.categories.filter((c) => c.parent_id !== null);

    for (const cat of parentCats) {
      const uid = cat.external_uid?.trim() || '';
      const key = `${cat.type}:${cat.name.trim().toLowerCase()}`;
      const existingId =
        (uid ? catByUid.get(uid) : undefined) ?? mainCatByKey.get(key);

      if (existingId) {
        catIdMap.set(cat.id, existingId);
      } else {
        const newUid = uid || `nalra:merge:cat:${Date.now().toString(36)}-${cat.id}`;
        const res = await db.runAsync(
          `INSERT INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, sub_enabled, external_uid
           )
           VALUES (NULL, ?, ?, ?, ?, ?, ?, ?);`,
          cat.name,
          cat.type,
          cat.icon || 'Tag',
          cat.order_seq,
          cat.is_deleted ? 1 : 0,
          cat.sub_enabled ? 1 : 0,
          newUid
        );
        const insertedId = res.lastInsertRowId;
        catIdMap.set(cat.id, insertedId);
        catByUid.set(newUid, insertedId);
        mainCatByKey.set(key, insertedId);
        summary.categoriesImported += 1;
      }
    }

    for (const cat of childCats) {
      const mappedParentId =
        cat.parent_id !== null ? (catIdMap.get(cat.parent_id) ?? null) : null;
      const uid = cat.external_uid?.trim() || '';
      const subKey = `${mappedParentId ?? 'root'}:${cat.type}:${cat.name.trim().toLowerCase()}`;
      const existingId =
        (uid ? catByUid.get(uid) : undefined) ??
        (mappedParentId !== null ? subCatByKey.get(subKey) : undefined);

      if (existingId) {
        catIdMap.set(cat.id, existingId);
      } else {
        const newUid = uid || `nalra:merge:cat:${Date.now().toString(36)}-${cat.id}`;
        const res = await db.runAsync(
          `INSERT INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, sub_enabled, external_uid
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          mappedParentId,
          cat.name,
          cat.type,
          cat.icon || 'Tag',
          cat.order_seq,
          cat.is_deleted ? 1 : 0,
          cat.sub_enabled ? 1 : 0,
          newUid
        );
        const insertedId = res.lastInsertRowId;
        catIdMap.set(cat.id, insertedId);
        catByUid.set(newUid, insertedId);
        if (mappedParentId !== null) {
          subCatByKey.set(subKey, insertedId);
        }
        summary.categoriesImported += 1;
      }
    }

    const existingTxUids = new Set<string>();
    for (const row of existingTxRows) {
      if (row.external_uid) {
        existingTxUids.add(row.external_uid);
      }
    }

    for (const tx of pkg.data.transactions) {
      const uid = tx.external_uid?.trim() || '';
      if (uid && existingTxUids.has(uid)) {
        summary.transactionsSkipped += 1;
        continue;
      }

      const mappedAccountId = accountIdMap.get(tx.account_id);
      if (!mappedAccountId) {
        summary.transactionsSkipped += 1;
        continue;
      }

      const mappedToAccountId =
        tx.to_account_id !== null
          ? (accountIdMap.get(tx.to_account_id) ?? null)
          : null;
      if (tx.type === 'transfer' && !mappedToAccountId) {
        summary.transactionsSkipped += 1;
        continue;
      }

      const mappedCategoryId =
        tx.category_id !== null ? (catIdMap.get(tx.category_id) ?? null) : null;
      const amount = roundCurrency(Math.abs(tx.amount));
      const newUid = uid || `nalra:merge:tx:${Date.now().toString(36)}-${tx.id}`;

      await db.runAsync(
        `INSERT INTO transactions (
           external_uid, type, account_id, to_account_id, category_id,
           amount, title, note, mindful_tag, receipt_uri, date_str, timestamp, created_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        newUid,
        tx.type,
        mappedAccountId,
        mappedToAccountId,
        mappedCategoryId,
        amount,
        tx.title ?? null,
        tx.note ?? null,
        tx.mindful_tag ?? null,
        resolveRestoredReceipt(tx.receipt_uri),
        tx.date_str,
        tx.timestamp,
        tx.created_at
      );

      existingTxUids.add(newUid);
      summary.transactionsImported += 1;

      if (tx.type === 'expense') {
        if (!newlyCreatedAccountIds.has(mappedAccountId)) {
          await adjustAccountBalance(db, mappedAccountId, -amount);
        }
      } else if (tx.type === 'income') {
        if (!newlyCreatedAccountIds.has(mappedAccountId)) {
          await adjustAccountBalance(db, mappedAccountId, amount);
        }
      } else if (tx.type === 'transfer') {
        if (!newlyCreatedAccountIds.has(mappedAccountId)) {
          await adjustAccountBalance(db, mappedAccountId, -amount);
        }
        if (
          mappedToAccountId !== null &&
          !newlyCreatedAccountIds.has(mappedToAccountId)
        ) {
          await adjustAccountBalance(db, mappedToAccountId, amount);
        }
      }
    }

    for (const setting of pkg.data.appSettings) {
      if (!setting.key || setting.key === 'device_install_id') {
        continue;
      }
      await db.runAsync(
        'INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?);',
        setting.key,
        setting.value
      );
    }
  });

  if (mode === 'replace') {
    cleanupUnreferencedReceipts(new Set(receiptPathMap.values()));
  }

  return summary;
}
