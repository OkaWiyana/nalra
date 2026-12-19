import { File, Paths } from 'expo-file-system';
import * as SQLite from 'expo-sqlite';
import { unzipSync } from 'fflate';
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

const TEMP_IMPORT_DB_NAME = 'moneyplus_import_temp.db';
const INVALID_BACKUP_MESSAGE =
  'File bukan backup Money+ (.MoneyPlusPack) yang valid.';

interface RawMoneyPlusAccount {
  id: number;
  account_type: number | null;
  name: string | null;
  currency_code: string | null;
  balance: number | string | null;
  disuse: number | null;
  order_index: number | null;
  note: string | null;
}

interface RawMoneyPlusCategory {
  id: number;
  name: string | null;
  type: number | null;
  order_index: number | null;
  group_id: number | null;
}

interface RawMoneyPlusBill {
  id: number;
  name: string | null;
  bill_type: number | null;
  account_id: number | null;
  category_id: number | null;
  createtime: number | string | null;
  money: number | string | null;
  note: string | null;
  transfer_to_id: number | null;
}

interface GroupTarget {
  name: string;
  type: AccountGroupType;
}

function mapAccountGroup(
  accountType: number | null,
  rawName: string
): GroupTarget {
  const nameLower = rawName.toLowerCase();

  switch (accountType) {
    case 1:
      if (
        /gopay|ovo|dana|shopee|linkaja|ewallet|e-wallet|qris|flazz|emoney|e-money/.test(
          nameLower
        )
      ) {
        return { name: 'E-Wallet', type: 'asset' };
      }
      return { name: 'Tunai', type: 'asset' };
    case 2:
      return { name: 'Bank', type: 'asset' };
    case 3:
    case 7:
      return { name: 'Pinjaman', type: 'liability' };
    case 4:
      return { name: 'Kartu Kredit', type: 'liability' };
    case 5:
      if (
        /tabungan|dana darurat|ibadah|galungan|kurban|nikah|self reward|deposito|celengan/.test(
          nameLower
        )
      ) {
        return { name: 'Tabungan', type: 'asset' };
      }
      return { name: 'Investasi', type: 'asset' };
    case 6:
      return { name: 'Piutang', type: 'asset' };
    default:
      return { name: 'Lainnya', type: 'asset' };
  }
}

export function formatBasedataText(rawText: string | null): string | null {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.toLowerCase().startsWith('basedata.')) {
    const cleaned = trimmed
      .slice('basedata.'.length)
      .replace(/[_-]+/g, ' ')
      .trim();
    if (cleaned) {
      return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
  }
  return trimmed;
}

function formatCategoryName(rawName: string | null): string {
  return formatBasedataText(rawName) ?? 'Kategori';
}

function inferMoneyPlusIcon(name: string, type: CategoryType): string {
  const lower = name.toLowerCase();
  if (
    lower.includes('food') ||
    lower.includes('makan') ||
    lower.includes('kuliner') ||
    lower.includes('beverage')
  ) {
    return 'Utensils';
  }
  if (
    lower.includes('hangout') ||
    lower.includes('kopi') ||
    lower.includes('coffee') ||
    lower.includes('cafe')
  ) {
    return 'Coffee';
  }
  if (lower.includes('transport') || lower.includes('ojek') || lower.includes('bensin')) {
    return 'Car';
  }
  if (
    lower.includes('tempat tinggal') ||
    lower.includes('residential') ||
    lower.includes('kos') ||
    lower.includes('rumah') ||
    lower.includes('sewa')
  ) {
    return 'Home';
  }
  if (lower.includes('hadiah') || lower.includes('gift') || lower.includes('hari raya')) {
    return 'Gift';
  }
  if (
    lower.includes('komunikasi') ||
    lower.includes('communication') ||
    lower.includes('pulsa') ||
    lower.includes('internet') ||
    lower.includes('kuota')
  ) {
    return 'Smartphone';
  }
  if (lower.includes('hiburan') || lower.includes('recreation') || lower.includes('game')) {
    return 'Gamepad2';
  }
  if (lower.includes('beautify') || lower.includes('perawatan') || lower.includes('skincare')) {
    return 'Sparkles';
  }
  if (lower.includes('kesehatan') || lower.includes('medical') || lower.includes('obat')) {
    return 'HeartPulse';
  }
  if (lower.includes('pajak') || lower.includes('tax') || lower.includes('bank')) {
    return 'Landmark';
  }
  if (lower.includes('pendidikan') || lower.includes('education') || lower.includes('kursus')) {
    return 'GraduationCap';
  }
  if (lower.includes('book') || lower.includes('buku')) {
    return 'BookOpen';
  }
  if (lower.includes('fashion') || lower.includes('pakaian') || lower.includes('baju')) {
    return 'Shirt';
  }
  if (lower.includes('shopping') || lower.includes('belanja') || lower.includes('monthly')) {
    return 'ShoppingBag';
  }
  if (lower.includes('donat') || lower.includes('donasi') || lower.includes('amal')) {
    return 'HandHeart';
  }
  if (lower.includes('sport') || lower.includes('olahraga') || lower.includes('gym')) {
    return 'Dumbbell';
  }
  if (lower.includes('laundry') || lower.includes('stationery')) {
    return 'Receipt';
  }
  if (lower.includes('gaji') || lower.includes('wage') || lower.includes('salary')) {
    return 'Wallet';
  }
  if (
    lower.includes('sampingan') ||
    lower.includes('parttime') ||
    lower.includes('freelance') ||
    lower.includes('usaha')
  ) {
    return 'Briefcase';
  }
  if (
    lower.includes('deviden') ||
    lower.includes('dividen') ||
    lower.includes('bunga') ||
    lower.includes('asset') ||
    lower.includes('invest')
  ) {
    return 'TrendingUp';
  }
  if (lower.includes('bonus')) {
    return 'Coins';
  }
  if (lower.includes('selisih')) {
    return 'Wrench';
  }
  if (lower.includes('other') || lower.includes('lain')) {
    return 'MoreHorizontal';
  }
  return type === 'income' ? 'Wallet' : 'Tag';
}

function parseAmount(raw: number | string | null | undefined): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    return 0;
  }
  return roundCurrency(num);
}

function parseTimestamp(raw: number | string | null | undefined): number {
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) {
    return Math.round(num);
  }
  return Date.now();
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

export async function importMoneyPlusFile(
  sourceUri: string
): Promise<MmbakImportSummary> {
  if (!sourceUri) {
    throw new Error('Lokasi file backup tidak ditemukan.');
  }

  let archiveBytes: Uint8Array;
  try {
    archiveBytes = await readPickedUriBytes(sourceUri);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Tidak dapat membaca file backup: ${detail}`);
  }

  let extracted: Record<string, Uint8Array>;
  try {
    extracted = unzipSync(archiveBytes);
  } catch {
    throw new Error(INVALID_BACKUP_MESSAGE);
  }

  const dbEntryKey = Object.keys(extracted).find((key) => {
    const normalized = key.replace(/\\/g, '/').toLowerCase();
    return normalized === 'account.db' || normalized.endsWith('/account.db');
  });

  if (!dbEntryKey) {
    throw new Error(
      `${INVALID_BACKUP_MESSAGE} File account.db tidak ditemukan di dalam arsip.`
    );
  }

  const accountDbBytes = extracted[dbEntryKey];
  if (!accountDbBytes || accountDbBytes.byteLength === 0) {
    throw new Error(INVALID_BACKUP_MESSAGE);
  }

  const tempFile = new File(Paths.cache, TEMP_IMPORT_DB_NAME);
  let sourceDb: SQLite.SQLiteDatabase | null = null;

  try {
    if (tempFile.exists) {
      tempFile.delete();
    }
    tempFile.create({ overwrite: true });
    await tempFile.write(accountDbBytes);

    sourceDb = await SQLite.openDatabaseAsync(
      TEMP_IMPORT_DB_NAME,
      { useNewConnection: true },
      Paths.cache.uri
    );

    const tableRows = await sourceDb.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table';"
    );
    const tableNames = new Set(tableRows.map((row) => row.name));

    if (
      !tableNames.has('account') ||
      !tableNames.has('category') ||
      !tableNames.has('bill')
    ) {
      throw new Error(
        `${INVALID_BACKUP_MESSAGE} Tabel account, category, atau bill tidak lengkap.`
      );
    }

    const rawAccounts = await sourceDb.getAllAsync<RawMoneyPlusAccount>(
      `SELECT id, account_type, name, currency_code, balance, disuse, "index" AS order_index, note
       FROM account
       ORDER BY id ASC;`
    );

    const rawCategories = await sourceDb.getAllAsync<RawMoneyPlusCategory>(
      `SELECT id, name, type, "index" AS order_index, group_id
       FROM category
       ORDER BY id ASC;`
    );

    const rawBills = await sourceDb.getAllAsync<RawMoneyPlusBill>(
      `SELECT id, name, bill_type, account_id, category_id, createtime, money, note, transfer_to_id
       FROM bill
       ORDER BY createtime ASC, id ASC;`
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

    const accountMap = new Map<number, number>();
    const categoryMap = new Map<number, number>();
    const newlyCreatedAccounts: Array<{ id: number; targetBalance: number }> = [];
    const createdAt = Date.now();

    await nalraDb.withTransactionAsync(async () => {
      const existingGroups = await nalraDb.getAllAsync<{
        id: number;
        name: string;
        order_seq: number;
      }>('SELECT id, name, order_seq FROM account_groups;');

      const groupIdByName = new Map<string, number>();
      let maxGroupSeq = 0;
      for (const group of existingGroups) {
        groupIdByName.set(group.name.trim().toLowerCase(), group.id);
        if (group.order_seq > maxGroupSeq) {
          maxGroupSeq = group.order_seq;
        }
      }

      const resolveGroupId = async (target: GroupTarget): Promise<number> => {
        const key = target.name.trim().toLowerCase();
        const existingId = groupIdByName.get(key);
        if (existingId) {
          return existingId;
        }

        maxGroupSeq += 1;
        const uid = `moneyplus:grp:${key.replace(/[^a-z0-9]+/g, '_')}`;
        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO account_groups (name, type, order_seq, external_uid)
           VALUES (?, ?, ?, ?);`,
          target.name,
          target.type,
          maxGroupSeq,
          uid
        );

        let groupId = insertRes.changes > 0 ? insertRes.lastInsertRowId : 0;
        if (insertRes.changes > 0) {
          summary.groupsImported += 1;
        } else {
          const found = await nalraDb.getFirstAsync<{ id: number }>(
            'SELECT id FROM account_groups WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1;',
            target.name
          );
          groupId = found?.id ?? 0;
        }

        if (groupId > 0) {
          groupIdByName.set(key, groupId);
        }
        return groupId;
      };

      // Langkah 1: Impor account -> accounts
      for (const acc of rawAccounts) {
        const name = (acc.name ?? '').trim() || 'Aset Impor';
        const groupId = await resolveGroupId(
          mapAccountGroup(acc.account_type, name)
        );
        const currency = (acc.currency_code ?? 'IDR').trim().toUpperCase() || 'IDR';
        const note = (acc.note ?? '').trim() || null;
        const orderSeq = Math.round(Number(acc.order_index ?? 0));
        const isArchived = acc.disuse && acc.disuse !== 0 ? 1 : 0;
        const targetBalance = parseAmount(acc.balance);
        const uid = `moneyplus:acc:${acc.id}`;

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO accounts (
             group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid
           )
           VALUES (?, ?, 0, 0, ?, ?, ?, ?, ?);`,
          groupId,
          name,
          currency,
          note,
          orderSeq,
          isArchived,
          uid
        );

        let accountId = insertRes.changes > 0 ? insertRes.lastInsertRowId : 0;
        if (insertRes.changes > 0) {
          summary.accountsImported += 1;
          newlyCreatedAccounts.push({ id: accountId, targetBalance });
        } else {
          const existing = await nalraDb.getFirstAsync<{ id: number }>(
            'SELECT id FROM accounts WHERE external_uid = ? LIMIT 1;',
            uid
          );
          accountId = existing?.id ?? 0;
        }

        if (accountId > 0) {
          accountMap.set(acc.id, accountId);
        }
      }

      // Langkah 2: Impor category -> categories (datar, tanpa induk wajib)
      for (const cat of rawCategories) {
        const catType: CategoryType = cat.type === 2 ? 'income' : 'expense';
        const name = formatCategoryName(cat.name);
        const icon = inferMoneyPlusIcon(name, catType);
        const orderSeq = Math.round(Number(cat.order_index ?? 0));
        const uid = `moneyplus:cat:${cat.id}`;

        const insertRes = await nalraDb.runAsync(
          `INSERT OR IGNORE INTO categories (
             parent_id, name, type, icon, order_seq, is_deleted, external_uid
           )
           VALUES (NULL, ?, ?, ?, ?, 0, ?);`,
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
            'SELECT id FROM categories WHERE external_uid = ? LIMIT 1;',
            uid
          );
          categoryId = existing?.id ?? 0;
        }

        if (categoryId > 0) {
          categoryMap.set(cat.id, categoryId);
        }
      }

      // Langkah 3: Impor bill -> transactions
      for (const bill of rawBills) {
        const amount = parseAmount(bill.money);
        if (amount <= 0) {
          summary.transactionsSkipped += 1;
          continue;
        }

        let txType: TransactionType | null = null;
        if (bill.bill_type === 1) {
          txType = 'expense';
        } else if (bill.bill_type === 2) {
          txType = 'income';
        } else if (bill.bill_type === 3) {
          txType = 'transfer';
        }

        if (!txType) {
          summary.transactionsSkipped += 1;
          continue;
        }

        const accountId =
          bill.account_id !== null ? accountMap.get(bill.account_id) : undefined;
        if (!accountId) {
          summary.transactionsSkipped += 1;
          continue;
        }

        let toAccountId: number | null = null;
        let categoryId: number | null = null;

        if (txType === 'transfer') {
          const targetId =
            bill.transfer_to_id !== null
              ? accountMap.get(bill.transfer_to_id)
              : undefined;
          if (!targetId || targetId === accountId) {
            summary.transactionsSkipped += 1;
            continue;
          }
          toAccountId = targetId;
        } else if (bill.category_id !== null) {
          categoryId = categoryMap.get(bill.category_id) ?? null;
        }

        const timestamp = parseTimestamp(bill.createtime);
        const dateStr = toDateStr(new Date(timestamp));
        const title = formatBasedataText(bill.name);
        const note = (bill.note ?? '').trim() || null;
        const externalUid = `moneyplus:bill:${bill.id}`;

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

      // Rekonsiliasi saldo akhir hanya untuk akun baru agar 100% cocok dengan account.balance di Money+
      // (mencakup penyesuaian saldo awal atau selisih log perubahan saldo).
      for (const acc of newlyCreatedAccounts) {
        const currentRow = await nalraDb.getFirstAsync<{ balance: number }>(
          'SELECT balance FROM accounts WHERE id = ? LIMIT 1;',
          acc.id
        );
        const currentBalance = roundCurrency(currentRow?.balance ?? 0);
        const diff = roundCurrency(acc.targetBalance - currentBalance);
        if (Math.abs(diff) >= 0.01) {
          await nalraDb.runAsync(
            `UPDATE accounts
             SET balance = ROUND(balance + ?, 2),
                 initial_balance = ROUND(initial_balance + ?, 2)
             WHERE id = ?;`,
            diff,
            diff,
            acc.id
          );
        }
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
