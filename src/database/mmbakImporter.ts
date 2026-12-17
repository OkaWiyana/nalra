import { File, Paths } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { getDatabase } from './db';
import { applyAccountBalanceDelta } from './queries';
import type {
  AccountGroupType,
  CategoryType,
  MmbakImportSummary,
  TransactionType,
} from '../types/finance';
import { roundCurrency } from '../utils/currency';
import { toDateStr } from '../utils/date';

const TEMP_IMPORT_DB_NAME = 'realbyte_import_temp.db';
const INVALID_BACKUP_MESSAGE = 'File bukan backup Realbyte Money Manager yang valid.';

interface RawAssetGroupRow {
  uid: string | number;
  ACC_GROUP_NAME: string | null;
  TYPE: number | string | null;
  ORDERSEQ: number | null;
}

interface RawAssetRow {
  uid: string | number;
  NIC_NAME: string | null;
  groupUid: string | number | null;
  currencyUid: string | null;
  ZDATA: string | null;
  ORDERSEQ: number | null;
}

interface RawCategoryRow {
  uid: string | number;
  NAME: string | null;
  pUid: string | number | null;
  TYPE: number | string | null;
  ORDERSEQ: number | null;
}

interface RawInOutcomeRow {
  uid: string | number;
  assetUid: string | number | null;
  toAssetUid: string | number | null;
  ctgUid: string | number | null;
  DO_TYPE: string | number | null;
  ZCONTENT: string | null;
  ZDATA: string | null;
  ZMONEY: string | number | null;
  AMOUNT_ACCOUNT: number | string | null;
  WDATE: string | null;
  ZDATE: number | string | null;
  txUidTrans: string | number | null;
}

function normalizeUid(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  return String(value).trim();
}

function mapAssetGroupType(rawType: number | string | null): AccountGroupType {
  const num = Number(rawType);
  // TYPE = 5 (Pinjaman) atau TYPE = 9 (Rekening minus) -> liability
  if (num === 5 || num === 9) {
    return 'liability';
  }
  return 'asset';
}

function cleanCategoryName(rawName: string): string {
  // Bersihkan awalan/akhiran emoji dari Realbyte agar tidak bertumpuk dengan ikon Lucide Nalra
  const stripped = rawName
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped || rawName.trim() || 'Kategori';
}

function inferCategoryIcon(name: string, type: CategoryType): string {
  const lower = name.toLowerCase();
  if (lower.includes('makan') || lower.includes('food') || lower.includes('kuliner') || name.includes('🍔') || name.includes('🍜') || name.includes('🍱')) {
    return 'Utensils';
  }
  if (lower.includes('kopi') || lower.includes('minum') || lower.includes('jajan') || name.includes('☕') || name.includes('🥤')) {
    return 'Coffee';
  }
  if (lower.includes('transport') || lower.includes('mobil') || lower.includes('ojek') || name.includes('🚗') || name.includes('🛵')) {
    return 'Car';
  }
  if (lower.includes('bensin') || lower.includes('bbm') || name.includes('⛽')) {
    return 'Fuel';
  }
  if (lower.includes('belanja') || lower.includes('shop') || name.includes('🛒') || name.includes('🛍')) {
    return 'ShoppingBag';
  }
  if (lower.includes('pakaian') || lower.includes('baju') || name.includes('👕') || name.includes('👗')) {
    return 'Shirt';
  }
  if (lower.includes('tagihan') || lower.includes('listrik') || lower.includes('air') || lower.includes('internet') || name.includes('🧾') || name.includes('⚡')) {
    return 'Receipt';
  }
  if (lower.includes('rumah') || lower.includes('kost') || lower.includes('sewa') || name.includes('🏠')) {
    return 'Home';
  }
  if (lower.includes('kesehatan') || lower.includes('obat') || lower.includes('dokter') || name.includes('💊') || name.includes('🏥')) {
    return 'HeartPulse';
  }
  if (lower.includes('hiburan') || lower.includes('game') || lower.includes('nonton') || name.includes('🎮') || name.includes('🎬')) {
    return 'Gamepad2';
  }
  if (lower.includes('pendidikan') || lower.includes('kursus') || lower.includes('buku') || name.includes('🎓') || name.includes('📚')) {
    return 'GraduationCap';
  }
  if (lower.includes('libur') || lower.includes('wisata') || lower.includes('travel') || name.includes('✈')) {
    return 'Plane';
  }
  if (lower.includes('gaji') || lower.includes('salary') || name.includes('💰') || name.includes('💵')) {
    return 'Wallet';
  }
  if (lower.includes('bonus') || lower.includes('hadiah') || lower.includes('thr') || name.includes('🎁')) {
    return 'Gift';
  }
  if (lower.includes('usaha') || lower.includes('bisnis') || lower.includes('freelance') || name.includes('💼')) {
    return 'Briefcase';
  }
  if (lower.includes('invest') || lower.includes('dividen') || lower.includes('bunga') || name.includes('📈')) {
    return 'TrendingUp';
  }
  return type === 'income' ? 'Wallet' : 'Tag';
}

function parseNumericValue(raw: string | number | null | undefined): number {
  if (raw === null || raw === undefined) {
    return Number.NaN;
  }
  if (typeof raw === 'number') {
    return raw;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    return Number.NaN;
  }
  // Tangani format angka dengan koma desimal (misal "42100,50") atau pemisah ribuan
  const normalized =
    /^-?\d+,\d{1,2}$/.test(trimmed)
      ? trimmed.replace(',', '.')
      : trimmed.replace(/,/g, '');
  return Number(normalized);
}

function parseTransactionAmount(row: RawInOutcomeRow): number {
  const accountAmount = parseNumericValue(row.AMOUNT_ACCOUNT);
  const zMoney = parseNumericValue(row.ZMONEY);

  const chosen =
    Number.isFinite(accountAmount) && accountAmount !== 0
      ? accountAmount
      : Number.isFinite(zMoney)
        ? zMoney
        : 0;

  return roundCurrency(Math.abs(chosen));
}

function parseTransactionDates(row: RawInOutcomeRow): {
  dateStr: string;
  timestamp: number;
} {
  const rawZDate = Number(row.ZDATE);
  const hasValidZDate = Number.isFinite(rawZDate) && rawZDate > 0;

  const rawWDate = row.WDATE ? String(row.WDATE).trim() : '';
  const isWDateValid = /^\d{4}-\d{2}-\d{2}$/.test(rawWDate);

  const dateStr = isWDateValid
    ? rawWDate
    : hasValidZDate
      ? toDateStr(new Date(rawZDate))
      : toDateStr(new Date());

  let timestamp = hasValidZDate ? Math.round(rawZDate) : Date.parse(dateStr);
  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    timestamp = Date.now();
  }

  return { dateStr, timestamp };
}

function isParentCategoryUid(pUid: string | number | null | undefined): boolean {
  const normalized = normalizeUid(pUid);
  return normalized === '' || normalized === '0';
}

function normalizeCurrency(currencyUid: string | null | undefined): string {
  const raw = (currencyUid ?? '').trim().toUpperCase();
  if (!raw || raw.includes('IDR') || raw === 'RP') {
    return 'IDR';
  }
  return raw.slice(0, 10);
}

async function stageBackupToTempFile(
  sourceUri: string,
  tempFile: File
): Promise<void> {
  try {
    const sourceFile = new File(sourceUri);
    await sourceFile.copy(tempFile);
    return;
  } catch (copyError) {
    try {
      const response = await fetch(sourceUri);
      const buffer = await response.arrayBuffer();
      tempFile.create({ overwrite: true });
      await tempFile.write(new Uint8Array(buffer));
      return;
    } catch {
      // Lanjutkan ke fallback SQLite backup jika URI file:// bisa dibuka langsung
    }

    if (!sourceUri.startsWith('file://')) {
      throw copyError;
    }

    const lastSlash = sourceUri.lastIndexOf('/');
    if (lastSlash <= 'file://'.length) {
      throw copyError;
    }

    const dirUri = sourceUri.slice(0, lastSlash);
    const fileName = decodeURIComponent(sourceUri.slice(lastSlash + 1));
    let rawSourceDb: SQLite.SQLiteDatabase | null = null;
    let destTempDb: SQLite.SQLiteDatabase | null = null;

    try {
      rawSourceDb = await SQLite.openDatabaseAsync(
        fileName,
        { useNewConnection: true },
        dirUri
      );
      destTempDb = await SQLite.openDatabaseAsync(
        TEMP_IMPORT_DB_NAME,
        { useNewConnection: true },
        Paths.cache.uri
      );
      await SQLite.backupDatabaseAsync({
        sourceDatabase: rawSourceDb,
        destDatabase: destTempDb,
      });
    } catch {
      throw copyError;
    } finally {
      await rawSourceDb?.closeAsync().catch(() => undefined);
      await destTempDb?.closeAsync().catch(() => undefined);
    }
  }
}

/**
 * Mengimpor data backup Realbyte Money Manager (`.mmbak`) ke `nalra.db` secara atomik & idempoten.
 */
export async function importMmbakFile(
  sourceUri: string
): Promise<MmbakImportSummary> {
  if (!sourceUri) {
    throw new Error('URI file backup tidak valid.');
  }

  const tempFile = new File(Paths.cache, TEMP_IMPORT_DB_NAME);
  let sourceDb: SQLite.SQLiteDatabase | null = null;

  try {
    if (tempFile.exists) {
      tempFile.delete();
    }

    await stageBackupToTempFile(sourceUri, tempFile);

    try {
      sourceDb = await SQLite.openDatabaseAsync(
        TEMP_IMPORT_DB_NAME,
        { useNewConnection: true },
        Paths.cache.uri
      );
    } catch {
      throw new Error(INVALID_BACKUP_MESSAGE);
    }

    const tables = await sourceDb.getAllAsync<{ name: string }>(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name IN ('ASSETGROUP', 'ASSETS', 'ZCATEGORY', 'INOUTCOME');`
    );
    const tableNames = new Set(tables.map((t) => t.name));

    if (!tableNames.has('ASSETS') || !tableNames.has('INOUTCOME')) {
      throw new Error(INVALID_BACKUP_MESSAGE);
    }

    const rawGroups = tableNames.has('ASSETGROUP')
      ? await sourceDb.getAllAsync<RawAssetGroupRow>(
          `SELECT uid, ACC_GROUP_NAME, TYPE, ORDERSEQ
           FROM ASSETGROUP
           WHERE IFNULL(IS_DEL, 0) = 0
           ORDER BY IFNULL(ORDERSEQ, 0) ASC;`
        )
      : [];

    const rawAssets = await sourceDb.getAllAsync<RawAssetRow>(
      `SELECT uid, NIC_NAME, groupUid, currencyUid, ZDATA, ORDERSEQ
       FROM ASSETS
       ORDER BY IFNULL(ORDERSEQ, 0) ASC;`
    );

    const rawCategories = tableNames.has('ZCATEGORY')
      ? await sourceDb.getAllAsync<RawCategoryRow>(
          `SELECT uid, NAME, pUid, TYPE, ORDERSEQ
           FROM ZCATEGORY
           WHERE IFNULL(C_IS_DEL, 0) = 0
           ORDER BY IFNULL(ORDERSEQ, 0) ASC;`
        )
      : [];

    const rawTransactions = await sourceDb.getAllAsync<RawInOutcomeRow>(
      `SELECT uid, assetUid, toAssetUid, ctgUid, DO_TYPE, ZCONTENT, ZDATA,
              ZMONEY, AMOUNT_ACCOUNT, WDATE, ZDATE, txUidTrans
       FROM INOUTCOME
       WHERE IFNULL(IS_DEL, 0) = 0
       ORDER BY IFNULL(ZDATE, 0) ASC;`
    );

    await sourceDb.closeAsync();
    sourceDb = null;

    const nalraDb = await getDatabase();

    const summary: MmbakImportSummary = {
      groupsImported: 0,
      accountsImported: 0,
      categoriesImported: 0,
      transactionsImported: 0,
      transactionsSkipped: 0,
    };

    await nalraDb.withTransactionAsync(async () => {
      const groupMap = new Map<string, number>();
      const assetMap = new Map<string, number>();
      const categoryMap = new Map<string, number>();

      // Langkah 1: ASSETGROUP -> account_groups
      for (const group of rawGroups) {
        const uid = normalizeUid(group.uid);
        if (!uid) {
          continue;
        }
        const name = (group.ACC_GROUP_NAME ?? '').trim() || 'Lainnya';
        const type = mapAssetGroupType(group.TYPE);
        const orderSeq = Math.round(Number(group.ORDERSEQ ?? 0));

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO account_groups (name, type, order_seq, external_uid)
           VALUES (?, ?, ?, ?);`,
          name,
          type,
          orderSeq,
          uid
        );

        let groupId = insertRes.changes > 0 ? insertRes.lastInsertRowId : 0;
        if (insertRes.changes > 0) {
          summary.groupsImported += 1;
        } else {
          const existing = await nalraDb.getFirstAsync<{ id: number }>(
            'SELECT id FROM account_groups WHERE external_uid = ?;',
            uid
          );
          groupId = existing?.id ?? 0;
        }

        if (groupId > 0) {
          groupMap.set(uid, groupId);
        }
      }

      // Pastikan ada fallback group jika ada asset tanpa groupUid valid
      const getFallbackGroupId = async (): Promise<number> => {
        const firstMapped = groupMap.values().next().value;
        if (firstMapped) {
          return firstMapped;
        }
        const existingGroup = await nalraDb.getFirstAsync<{ id: number }>(
          'SELECT id FROM account_groups ORDER BY order_seq ASC, id ASC LIMIT 1;'
        );
        if (existingGroup) {
          return existingGroup.id;
        }
        const fallbackRes = await nalraDb.runAsync(
          `INSERT INTO account_groups (name, type, order_seq, external_uid)
           VALUES ('Lainnya', 'asset', 99, 'nalra:import:fallback_group');`
        );
        return fallbackRes.lastInsertRowId;
      };

      // Langkah 2: ASSETS -> accounts (balance awal 0, dihitung dari INOUTCOME)
      for (const asset of rawAssets) {
        const uid = normalizeUid(asset.uid);
        if (!uid) {
          continue;
        }

        const rawGroupUid = normalizeUid(asset.groupUid);
        const groupId =
          (rawGroupUid ? groupMap.get(rawGroupUid) : undefined) ??
          (await getFallbackGroupId());

        const name = (asset.NIC_NAME ?? '').trim() || 'Akun Impor';
        const currency = normalizeCurrency(asset.currencyUid);
        const note = asset.ZDATA ? String(asset.ZDATA).trim() || null : null;
        const orderSeq = Math.round(Number(asset.ORDERSEQ ?? 0));

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO accounts (
             group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid
           )
           VALUES (?, ?, 0, 0, ?, ?, ?, 0, ?);`,
          groupId,
          name,
          currency,
          note,
          orderSeq,
          uid
        );

        let accountId = insertRes.changes > 0 ? insertRes.lastInsertRowId : 0;
        if (insertRes.changes > 0) {
          summary.accountsImported += 1;
        } else {
          const existing = await nalraDb.getFirstAsync<{ id: number }>(
            'SELECT id FROM accounts WHERE external_uid = ?;',
            uid
          );
          accountId = existing?.id ?? 0;
        }

        if (accountId > 0) {
          assetMap.set(uid, accountId);
        }
      }

      // Langkah 3 & 4: ZCATEGORY Induk lalu Anak -> categories
      const parentCategories = rawCategories.filter((cat) =>
        isParentCategoryUid(cat.pUid)
      );
      const childCategories = rawCategories.filter(
        (cat) => !isParentCategoryUid(cat.pUid)
      );

      const upsertCategory = async (
        cat: RawCategoryRow,
        parentId: number | null
      ): Promise<void> => {
        const uid = normalizeUid(cat.uid);
        if (!uid) {
          return;
        }
        const typeNum = Number(cat.TYPE);
        if (typeNum !== 0 && typeNum !== 1) {
          return;
        }
        const catType: CategoryType = typeNum === 0 ? 'income' : 'expense';
        const rawName = (cat.NAME ?? '').trim() || 'Kategori';
        const icon = inferCategoryIcon(rawName, catType);
        const name = cleanCategoryName(rawName);
        const orderSeq = Math.round(Number(cat.ORDERSEQ ?? 0));

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, external_uid
           )
           VALUES (?, ?, ?, ?, ?, 0, ?);`,
          parentId,
          name,
          catType,
          icon,
          orderSeq,
          uid
        );

        let categoryId = insertRes.changes > 0 ? insertRes.lastInsertRowId : 0;
        if (insertRes.changes > 0) {
          summary.categoriesImported += 1;
        } else {
          const existing = await nalraDb.getFirstAsync<{ id: number }>(
            'SELECT id FROM categories WHERE external_uid = ?;',
            uid
          );
          categoryId = existing?.id ?? 0;
          if (categoryId > 0) {
            await nalraDb.runAsync(
              'UPDATE categories SET type = ?, parent_id = ? WHERE id = ?;',
              catType,
              parentId,
              categoryId
            );
          }
        }

        if (categoryId > 0) {
          categoryMap.set(uid, categoryId);
        }
      };

      for (const parentCat of parentCategories) {
        await upsertCategory(parentCat, null);
      }

      for (const childCat of childCategories) {
        const parentUid = normalizeUid(childCat.pUid);
        const resolvedParentId = categoryMap.get(parentUid) ?? null;
        await upsertCategory(childCat, resolvedParentId);
      }

      // Langkah 5: INOUTCOME -> transactions + update accounts.balance
      const createdAt = Date.now();

      for (const row of rawTransactions) {
        const doType = String(row.DO_TYPE ?? '').trim();

        // SKIP Transfer In (duplikat pasangan dari DO_TYPE = '3')
        if (doType === '4') {
          continue;
        }

        let txType: TransactionType | null = null;
        let accountId: number | undefined;
        let toAccountId: number | null = null;
        let categoryId: number | null = null;
        let externalUid = '';

        const srcAssetUid = normalizeUid(row.assetUid);
        const dstAssetUid = normalizeUid(row.toAssetUid);
        const ctgUid = normalizeUid(row.ctgUid);

        if (doType === '3') {
          txType = 'transfer';
          accountId = assetMap.get(srcAssetUid);
          toAccountId = assetMap.get(dstAssetUid) ?? null;
          categoryId = null;
          externalUid = normalizeUid(row.txUidTrans) || normalizeUid(row.uid);
        } else if (doType === '0') {
          txType = 'income';
          accountId = assetMap.get(srcAssetUid);
          categoryId =
            ctgUid === '-4' || !ctgUid
              ? null
              : (categoryMap.get(ctgUid) ?? null);
          externalUid = normalizeUid(row.uid);
        } else if (doType === '1' || doType === '7' || doType === '-4') {
          txType = 'expense';
          accountId = assetMap.get(srcAssetUid);
          categoryId =
            ctgUid === '-4' || !ctgUid
              ? null
              : (categoryMap.get(ctgUid) ?? null);
          externalUid = normalizeUid(row.uid);
        } else {
          summary.transactionsSkipped += 1;
          continue;
        }

        if (!txType || !accountId || !externalUid) {
          summary.transactionsSkipped += 1;
          continue;
        }

        if (txType === 'transfer' && (!toAccountId || toAccountId === accountId)) {
          summary.transactionsSkipped += 1;
          continue;
        }

        const amount = parseTransactionAmount(row);
        const { dateStr, timestamp } = parseTransactionDates(row);
        const title = row.ZCONTENT ? String(row.ZCONTENT).trim() || null : null;
        const note = row.ZDATA ? String(row.ZDATA).trim() || null : null;

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO transactions (
             external_uid, type, account_id, to_account_id, category_id,
             amount, title, note, mindful_tag, date_str, timestamp, created_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?);`,
          externalUid,
          txType,
          accountId,
          toAccountId,
          categoryId,
          amount,
          title,
          note,
          dateStr,
          timestamp,
          createdAt
        );

        if (insertRes.changes === 0) {
          summary.transactionsSkipped += 1;
          continue;
        }

        summary.transactionsImported += 1;

        await applyAccountBalanceDelta(
          nalraDb,
          txType,
          accountId,
          toAccountId,
          amount,
          1
        );
      }
      // Hapus hanya grup seed yang namanya duplikat dengan grup impor Realbyte dan belum dipakai akun,
      // agar grup bawaan seperti E-Wallet tetap tersedia tanpa menimbulkan duplikat nama.
      if (rawGroups.length > 0) {
        await nalraDb.runAsync(
          `DELETE FROM account_groups
           WHERE external_uid LIKE 'nalra:seed:group:%'
             AND id NOT IN (SELECT DISTINCT group_id FROM accounts)
             AND EXISTS (
               SELECT 1 FROM account_groups g2
               WHERE g2.id != account_groups.id
                 AND LOWER(TRIM(g2.name)) = LOWER(TRIM(account_groups.name))
             );`
        );
      }
      if (rawCategories.length > 0) {
        await nalraDb.runAsync(
          `DELETE FROM categories
           WHERE external_uid LIKE 'nalra:seed:cat:%'
             AND id NOT IN (SELECT DISTINCT category_id FROM transactions WHERE category_id IS NOT NULL)
             AND id NOT IN (SELECT DISTINCT category_id FROM budgets WHERE category_id IS NOT NULL);`
        );
      }
    });

    return summary;
  } finally {
    if (sourceDb) {
      await sourceDb.closeAsync().catch(() => undefined);
    }
    await SQLite.deleteDatabaseAsync(TEMP_IMPORT_DB_NAME, Paths.cache.uri).catch(
      () => undefined
    );
    if (tempFile.exists) {
      try {
        tempFile.delete();
      } catch {
        // Abaikan kegagalan cleanup file sementara
      }
    }
  }
}
