import type * as SQLite from 'expo-sqlite';
import { getDatabase } from './db';
import type {
  AccountGroup,
  AccountGroupInput,
  AccountGroupUpdateInput,
  AccountInput,
  AccountUpdateInput,
  AccountWithGroup,
  BalanceSummary,
  Category,
  CategoryInput,
  CategoryStatItem,
  CategoryType,
  CategoryUpdateInput,
  DailyReminderSettings,
  DailyTransactionGroup,
  MonthlyBreakdownItem,
  MonthlySummary,
  ThemeMode,
  TransactionInput,
  TransactionType,
  TransactionWithDetails,
  WeeklyBreakdownItem,
  WrappedHighlightTx,
  WrappedMonthlyPoint,
  WrappedWeekdayStat,
  YearlyWrappedStats,
} from '../types/finance';
import { roundCurrency } from '../utils/currency';
import {
  combineDateStrAndTime,
  INDONESIAN_DAYS,
  parseDateStr,
} from '../utils/date';
import {
  deleteReceiptImage,
  parseReceiptUris,
  serializeReceiptUris,
} from '../utils/receipt';

async function resolveDb(db?: SQLite.SQLiteDatabase): Promise<SQLite.SQLiteDatabase> {
  return db ?? getDatabase();
}

function generateNalraUid(prefix: 'grp' | 'acc' | 'cat' | 'tx'): string {
  return `nalra:${prefix}:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getAccountGroups(
  db?: SQLite.SQLiteDatabase
): Promise<AccountGroup[]> {
  const database = await resolveDb(db);
  return database.getAllAsync<AccountGroup>(
    `SELECT id, name, type, order_seq, external_uid
     FROM account_groups
     ORDER BY order_seq ASC, id ASC;`
  );
}

export async function createAccountGroup(
  input: AccountGroupInput,
  db?: SQLite.SQLiteDatabase
): Promise<number> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama jenis aset wajib diisi.');
  }

  const duplicate = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM account_groups WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1;',
    trimmedName
  );
  if (duplicate) {
    throw new Error(`Jenis aset "${trimmedName}" sudah ada.`);
  }

  const maxOrderRow = await database.getFirstAsync<{ max_seq: number | null }>(
    'SELECT MAX(order_seq) AS max_seq FROM account_groups;'
  );
  const nextSeq = (maxOrderRow?.max_seq ?? 0) + 1;

  const result = await database.runAsync(
    `INSERT INTO account_groups (name, type, order_seq, external_uid)
     VALUES (?, ?, ?, ?);`,
    trimmedName,
    input.type,
    nextSeq,
    generateNalraUid('grp')
  );

  return result.lastInsertRowId;
}

export async function updateAccountGroup(
  id: number,
  input: AccountGroupUpdateInput,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama jenis aset wajib diisi.');
  }

  const duplicate = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM account_groups WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) AND id != ? LIMIT 1;',
    trimmedName,
    id
  );
  if (duplicate) {
    throw new Error(`Jenis aset "${trimmedName}" sudah ada.`);
  }

  await database.runAsync(
    `UPDATE account_groups
     SET name = ?,
         type = ?
     WHERE id = ?;`,
    trimmedName,
    input.type,
    id
  );
}

export async function deleteAccountGroup(
  id: number,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);

  const totalRow = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM account_groups;'
  );
  if ((totalRow?.count ?? 0) <= 1) {
    throw new Error('Minimal harus tersedia satu jenis aset.');
  }

  const usedRow = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM accounts WHERE group_id = ?;',
    id
  );
  const usedCount = usedRow?.count ?? 0;
  if (usedCount > 0) {
    throw new Error(
      `Jenis aset ini masih dipakai oleh ${usedCount} aset. Pindahkan atau hapus aset tersebut terlebih dahulu.`
    );
  }

  await database.runAsync('DELETE FROM account_groups WHERE id = ?;', id);
}

export async function getAccounts(
  includeArchived = false,
  db?: SQLite.SQLiteDatabase
): Promise<AccountWithGroup[]> {
  const database = await resolveDb(db);
  const whereClause = includeArchived ? '' : 'WHERE a.is_archived = 0';

  return database.getAllAsync<AccountWithGroup>(
    `SELECT
       a.id,
       a.group_id,
       a.name,
       a.balance,
       a.initial_balance,
       a.currency,
       a.note,
       a.order_seq,
       a.is_archived,
       a.external_uid,
       ag.name AS group_name,
       ag.type AS group_type
     FROM accounts a
     INNER JOIN account_groups ag ON ag.id = a.group_id
     ${whereClause}
     ORDER BY ag.order_seq ASC, a.order_seq ASC, a.id ASC;`
  );
}

export async function createAccount(
  input: AccountInput,
  db?: SQLite.SQLiteDatabase
): Promise<number> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama akun wajib diisi.');
  }

  const initialBalance = roundCurrency(input.initial_balance ?? 0);
  const maxOrderRow = await database.getFirstAsync<{ max_seq: number | null }>(
    'SELECT MAX(order_seq) AS max_seq FROM accounts;'
  );
  const nextSeq = (maxOrderRow?.max_seq ?? 0) + 1;

  const externalUid = generateNalraUid('acc');
  const result = await database.runAsync(
    `INSERT INTO accounts (group_id, name, balance, initial_balance, currency, note, order_seq, is_archived, external_uid)
     VALUES (?, ?, ?, ?, 'IDR', ?, ?, 0, ?);`,
    input.group_id,
    trimmedName,
    initialBalance,
    initialBalance,
    input.note?.trim() || null,
    nextSeq,
    externalUid
  );

  return result.lastInsertRowId;
}

export async function updateAccount(
  id: number,
  input: AccountUpdateInput,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama akun wajib diisi.');
  }

  const roundedBalance = roundCurrency(input.balance);
  await database.runAsync(
    `UPDATE accounts
     SET group_id = ?,
         name = ?,
         balance = ?,
         note = ?
     WHERE id = ?;`,
    input.group_id,
    trimmedName,
    roundedBalance,
    input.note?.trim() || null,
    id
  );
}

export async function archiveAccount(
  id: number,
  isArchived = true,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  await database.runAsync(
    'UPDATE accounts SET is_archived = ? WHERE id = ?;',
    isArchived ? 1 : 0,
    id
  );
}

export async function getAccountTransactionCount(
  id: number,
  db?: SQLite.SQLiteDatabase
): Promise<number> {
  const database = await resolveDb(db);
  const row = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM transactions WHERE account_id = ? OR to_account_id = ?;',
    id,
    id
  );
  return row?.count ?? 0;
}

/**
 * Menghapus dompet secara permanen beserta seluruh riwayat transaksinya.
 * Saldo dompet lain yang pernah bertransaksi (transfer) dengan dompet ini
 * TIDAK diubah agar saldo aktual dompet lain tetap akurat.
 */
export async function deleteAccountPermanently(
  id: number,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  const receiptUrisToDelete: string[] = [];

  await database.withTransactionAsync(async () => {
    const receiptRows = await database.getAllAsync<{ receipt_uri: string }>(
      `SELECT receipt_uri
       FROM transactions
       WHERE (account_id = ? OR to_account_id = ?) AND receipt_uri IS NOT NULL;`,
      id,
      id
    );
    for (const row of receiptRows) {
      if (row.receipt_uri) {
        receiptUrisToDelete.push(row.receipt_uri);
      }
    }

    await database.runAsync(
      'DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?;',
      id,
      id
    );
    await database.runAsync('DELETE FROM accounts WHERE id = ?;', id);
  });

  for (const uri of receiptUrisToDelete) {
    deleteReceiptImage(uri);
  }
}

export async function createCategory(
  input: CategoryInput,
  db?: SQLite.SQLiteDatabase
): Promise<number> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama kategori wajib diisi.');
  }

  const maxOrderRow = await database.getFirstAsync<{ max_seq: number | null }>(
    'SELECT MAX(order_seq) AS max_seq FROM categories WHERE type = ?;',
    input.type
  );
  const nextSeq = (maxOrderRow?.max_seq ?? 0) + 1;

  const subEnabled = input.sub_enabled ? 1 : 0;
  const externalUid = generateNalraUid('cat');

  const result = await database.runAsync(
    `INSERT INTO categories (parent_id, name, type, icon, order_seq, is_deleted, sub_enabled, external_uid)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?);`,
    input.parent_id ?? null,
    trimmedName,
    input.type,
    input.icon || 'Tag',
    nextSeq,
    subEnabled,
    externalUid
  );

  return result.lastInsertRowId;
}

export async function updateCategory(
  id: number,
  input: CategoryUpdateInput,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  const trimmedName = input.name.trim();
  if (!trimmedName) {
    throw new Error('Nama kategori wajib diisi.');
  }

  if (input.sub_enabled !== undefined) {
    await database.runAsync(
      `UPDATE categories
       SET name = ?,
           icon = ?,
           parent_id = ?,
           sub_enabled = ?
       WHERE id = ?;`,
      trimmedName,
      input.icon || 'Tag',
      input.parent_id ?? null,
      input.sub_enabled ? 1 : 0,
      id
    );
    return;
  }

  await database.runAsync(
    `UPDATE categories
     SET name = ?,
         icon = ?,
         parent_id = ?
     WHERE id = ?;`,
    trimmedName,
    input.icon || 'Tag',
    input.parent_id ?? null,
    id
  );
}

export async function deleteCategory(
  id: number,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  await database.runAsync(
    'UPDATE categories SET is_deleted = 1 WHERE id = ? OR parent_id = ?;',
    id,
    id
  );
}

export async function getCategories(
  type?: CategoryType,
  includeDeleted = false,
  db?: SQLite.SQLiteDatabase
): Promise<Category[]> {
  const database = await resolveDb(db);
  const conditions: string[] = [];
  const params: string[] = [];

  if (!includeDeleted) {
    conditions.push('is_deleted = 0');
  }
  if (type) {
    conditions.push('type = ?');
    params.push(type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  return database.getAllAsync<Category>(
    `SELECT id, parent_id, name, type, icon, order_seq, is_deleted, COALESCE(sub_enabled, 0) AS sub_enabled, external_uid
     FROM categories
     ${whereClause}
     ORDER BY CASE WHEN parent_id IS NULL THEN 0 ELSE 1 END ASC, order_seq ASC, id ASC;`,
    params
  );
}

/**
 * Menghitung ringkasan aset, liabilitas, dan kekayaan bersih dari daftar akun aktif.
 * Akun liabilitas yang bersaldo negatif (utang) direpresentasikan sebagai nilai positif
 * pada `totalLiabilities` sehingga `netWorth = totalAssets - totalLiabilities`.
 */
export function calculateBalanceSummary(
  accounts: readonly Pick<AccountWithGroup, 'balance' | 'group_type' | 'is_archived'>[]
): BalanceSummary {
  let totalAssets = 0;
  let liabilityLedgerSum = 0;

  for (const account of accounts) {
    if (account.is_archived !== 0) {
      continue;
    }

    const balance = roundCurrency(account.balance);
    if (account.group_type === 'liability') {
      liabilityLedgerSum = roundCurrency(liabilityLedgerSum + balance);
    } else {
      totalAssets = roundCurrency(totalAssets + balance);
    }
  }

  const totalLiabilities = liabilityLedgerSum === 0 ? 0 : -liabilityLedgerSum;
  const netWorth = roundCurrency(totalAssets - totalLiabilities);

  return {
    totalAssets,
    totalLiabilities,
    netWorth,
  };
}

export async function getBalanceSummary(
  db?: SQLite.SQLiteDatabase
): Promise<BalanceSummary> {
  const accounts = await getAccounts(false, db);
  return calculateBalanceSummary(accounts);
}

const TRANSACTION_SELECT_SQL = `
  SELECT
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
    t.receipt_uri,
    t.date_str,
    t.timestamp,
    t.created_at,
    a.name AS account_name,
    ta.name AS to_account_name,
    c.name AS category_name,
    c.icon AS category_icon,
    pc.name AS parent_category_name,
    COALESCE(pc.sub_enabled, 0) AS parent_sub_enabled
  FROM transactions t
  INNER JOIN accounts a ON a.id = t.account_id
  LEFT JOIN accounts ta ON ta.id = t.to_account_id
  LEFT JOIN categories c ON c.id = t.category_id
  LEFT JOIN categories pc ON pc.id = c.parent_id
`;

const STATS_PALETTE = [
  '#3A6B59', // Forest Pine (high contrast on light & dark)
  '#D69148', // Warm Amber
  '#4A6FA5', // Slate Blue
  '#2E7D5B', // Forest Emerald
  '#C0564B', // Terracotta Red
  '#7A6F9B', // Muted Plum
  '#4E878C', // Sage Teal
  '#B67858', // Warm Clay
  '#6E7F5E', // Olive Moss
  '#8C8275', // Warm Stone
] as const;

export async function getTransactionsByMonth(
  monthStr: string,
  db?: SQLite.SQLiteDatabase
): Promise<TransactionWithDetails[]> {
  const database = await resolveDb(db);
  return database.getAllAsync<TransactionWithDetails>(
    `${TRANSACTION_SELECT_SQL}
     WHERE t.date_str LIKE ?
     ORDER BY t.date_str DESC, t.timestamp DESC, t.id DESC;`,
    `${monthStr}-%`
  );
}

export async function getTransactionsByAccountAndDateRange(
  accountId: number,
  startDateStr: string,
  endDateStr: string,
  db?: SQLite.SQLiteDatabase
): Promise<TransactionWithDetails[]> {
  const database = await resolveDb(db);
  return database.getAllAsync<TransactionWithDetails>(
    `${TRANSACTION_SELECT_SQL}
     WHERE t.date_str >= ? AND t.date_str <= ?
       AND (t.account_id = ? OR t.to_account_id = ?)
     ORDER BY t.date_str DESC, t.timestamp DESC, t.id DESC;`,
    [startDateStr, endDateStr, accountId, accountId]
  );
}

export async function getYearlyMonthlyBreakdown(
  year: number,
  db?: SQLite.SQLiteDatabase
): Promise<MonthlyBreakdownItem[]> {
  const database = await resolveDb(db);
  const rows = await database.getAllAsync<{
    month_str: string;
    total_income: number;
    total_expense: number;
  }>(
    `SELECT
       substr(date_str, 1, 7) AS month_str,
       SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS total_income,
       SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expense
     FROM transactions
     WHERE date_str LIKE ? AND type IN ('income', 'expense')
     GROUP BY substr(date_str, 1, 7)
     ORDER BY month_str DESC;`,
    `${year}-%`
  );

  const byMonth = new Map<string, { income: number; expense: number }>();
  for (const row of rows) {
    byMonth.set(row.month_str, {
      income: roundCurrency(row.total_income ?? 0),
      expense: roundCurrency(row.total_expense ?? 0),
    });
  }

  // Kembalikan 12 bulan dari Desember ke Januari agar mudah dibaca
  const result: MonthlyBreakdownItem[] = [];
  for (let monthIndex = 11; monthIndex >= 0; monthIndex--) {
    const monthStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const entry = byMonth.get(monthStr);
    const totalIncome = entry?.income ?? 0;
    const totalExpense = entry?.expense ?? 0;
    result.push({
      monthStr,
      monthIndex,
      totalIncome,
      totalExpense,
      netCashflow: roundCurrency(totalIncome - totalExpense),
    });
  }

  return result;
}

export async function getWeeklyBreakdownForMonth(
  monthStr: string,
  db?: SQLite.SQLiteDatabase
): Promise<WeeklyBreakdownItem[]> {
  const database = await resolveDb(db);
  const rows = await database.getAllAsync<{
    day_num: number;
    type: 'income' | 'expense';
    amount: number;
  }>(
    `SELECT
       CAST(substr(date_str, 9, 2) AS INTEGER) AS day_num,
       type,
       amount
     FROM transactions
     WHERE date_str LIKE ? AND type IN ('income', 'expense');`,
    `${monthStr}-%`
  );

  const [yearStr, monthPartStr] = monthStr.split('-');
  const year = Number.parseInt(yearStr ?? '', 10) || new Date().getFullYear();
  const monthIdx = (Number.parseInt(monthPartStr ?? '', 10) || 1) - 1;
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

  const buckets: WeeklyBreakdownItem[] = [
    { weekNumber: 1, label: 'Minggu 1 (Tgl 1–7)', totalIncome: 0, totalExpense: 0, netCashflow: 0 },
    { weekNumber: 2, label: 'Minggu 2 (Tgl 8–14)', totalIncome: 0, totalExpense: 0, netCashflow: 0 },
    { weekNumber: 3, label: 'Minggu 3 (Tgl 15–21)', totalIncome: 0, totalExpense: 0, netCashflow: 0 },
    { weekNumber: 4, label: `Minggu 4 (Tgl 22–${daysInMonth})`, totalIncome: 0, totalExpense: 0, netCashflow: 0 },
  ];

  for (const row of rows) {
    const bucketIdx = row.day_num <= 7 ? 0 : row.day_num <= 14 ? 1 : row.day_num <= 21 ? 2 : 3;
    const amt = roundCurrency(row.amount);
    if (row.type === 'income') {
      buckets[bucketIdx].totalIncome = roundCurrency(
        buckets[bucketIdx].totalIncome + amt
      );
    } else {
      buckets[bucketIdx].totalExpense = roundCurrency(
        buckets[bucketIdx].totalExpense + amt
      );
    }
  }

  for (const bucket of buckets) {
    bucket.netCashflow = roundCurrency(bucket.totalIncome - bucket.totalExpense);
  }

  return buckets;
}

export async function getCategoryStatsByDateRange(
  startDateStr: string,
  endDateStr: string,
  type: CategoryType,
  accountId: number | null = null,
  searchQuery = '',
  db?: SQLite.SQLiteDatabase
): Promise<CategoryStatItem[]> {
  const database = await resolveDb(db);
  const params: Array<string | number> = [startDateStr, endDateStr, type];
  let extraClauses = '';

  if (accountId !== null) {
    extraClauses += ' AND (t.account_id = ? OR t.to_account_id = ?)';
    params.push(accountId, accountId);
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  if (trimmedQuery) {
    const likePattern = `%${trimmedQuery}%`;
    extraClauses +=
      " AND (LOWER(COALESCE(t.title, '')) LIKE ? OR LOWER(COALESCE(t.note, '')) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(COALESCE(pc.name, '')) LIKE ? OR LOWER(COALESCE(a.name, '')) LIKE ?)";
    params.push(likePattern, likePattern, likePattern, likePattern, likePattern);
  }

  const rows = await database.getAllAsync<{
    category_id: number | null;
    category_name: string | null;
    category_icon: string | null;
    total_amount: number;
    tx_count: number;
  }>(
    `SELECT
       CASE
         WHEN pc.id IS NOT NULL AND COALESCE(pc.sub_enabled, 0) = 1 THEN c.id
         ELSE COALESCE(pc.id, c.id)
       END AS category_id,
       CASE
         WHEN pc.id IS NOT NULL AND COALESCE(pc.sub_enabled, 0) = 1 THEN COALESCE(c.name, 'Tanpa Kategori')
         ELSE COALESCE(pc.name, c.name, 'Tanpa Kategori')
       END AS category_name,
       CASE
         WHEN pc.id IS NOT NULL AND COALESCE(pc.sub_enabled, 0) = 1 THEN COALESCE(c.icon, 'Tag')
         ELSE COALESCE(pc.icon, c.icon, 'Tag')
       END AS category_icon,
       SUM(t.amount) AS total_amount,
       COUNT(t.id) AS tx_count
     FROM transactions t
     INNER JOIN accounts a ON a.id = t.account_id
     LEFT JOIN categories c ON c.id = t.category_id
     LEFT JOIN categories pc ON pc.id = c.parent_id
     WHERE t.date_str >= ? AND t.date_str <= ? AND t.type = ?${extraClauses}
     GROUP BY CASE
       WHEN pc.id IS NOT NULL AND COALESCE(pc.sub_enabled, 0) = 1 THEN c.id
       ELSE COALESCE(pc.id, c.id)
     END
     ORDER BY total_amount DESC;`,
    params
  );

  const grandTotal = roundCurrency(
    rows.reduce((sum, r) => sum + roundCurrency(r.total_amount), 0)
  );
  if (grandTotal <= 0) {
    return [];
  }

  return rows.map((row, index) => {
    const totalAmount = roundCurrency(row.total_amount);
    const percentage = Math.round((totalAmount / grandTotal) * 1000) / 10;
    return {
      categoryId: row.category_id,
      categoryName: row.category_name ?? 'Tanpa Kategori',
      categoryIcon: row.category_icon ?? 'Tag',
      totalAmount,
      transactionCount: row.tx_count,
      percentage,
      color: STATS_PALETTE[index % STATS_PALETTE.length],
    };
  });
}

export async function getCategoryStatsByMonth(
  monthStr: string,
  type: CategoryType,
  db?: SQLite.SQLiteDatabase
): Promise<CategoryStatItem[]> {
  return getCategoryStatsByDateRange(
    `${monthStr}-01`,
    `${monthStr}-31`,
    type,
    null,
    '',
    db
  );
}

export async function getTransactionsByCategoryAndDateRange(
  startDateStr: string,
  endDateStr: string,
  type: CategoryType,
  categoryId: number | null,
  accountId: number | null = null,
  searchQuery = '',
  db?: SQLite.SQLiteDatabase
): Promise<TransactionWithDetails[]> {
  const database = await resolveDb(db);
  const params: Array<string | number> = [startDateStr, endDateStr, type];

  let extraClauses = ' AND t.category_id IS NULL';
  if (categoryId !== null) {
    extraClauses =
      ' AND (t.category_id = ? OR (c.parent_id = ? AND COALESCE(pc.sub_enabled, 0) = 0))';
    params.push(categoryId, categoryId);
  }

  if (accountId !== null) {
    extraClauses += ' AND (t.account_id = ? OR t.to_account_id = ?)';
    params.push(accountId, accountId);
  }

  const trimmedQuery = searchQuery.trim().toLowerCase();
  if (trimmedQuery) {
    const likePattern = `%${trimmedQuery}%`;
    extraClauses +=
      " AND (LOWER(COALESCE(t.title, '')) LIKE ? OR LOWER(COALESCE(t.note, '')) LIKE ? OR LOWER(COALESCE(c.name, '')) LIKE ? OR LOWER(COALESCE(pc.name, '')) LIKE ? OR LOWER(COALESCE(a.name, '')) LIKE ?)";
    params.push(likePattern, likePattern, likePattern, likePattern, likePattern);
  }

  return database.getAllAsync<TransactionWithDetails>(
    `${TRANSACTION_SELECT_SQL}
     WHERE t.date_str >= ? AND t.date_str <= ? AND t.type = ?${extraClauses}
     ORDER BY t.date_str DESC, t.timestamp DESC, t.id DESC;`,
    params
  );
}

export async function getTransactionsByCategoryAndMonth(
  monthStr: string,
  type: CategoryType,
  categoryId: number | null,
  db?: SQLite.SQLiteDatabase
): Promise<TransactionWithDetails[]> {
  return getTransactionsByCategoryAndDateRange(
    `${monthStr}-01`,
    `${monthStr}-31`,
    type,
    categoryId,
    null,
    '',
    db
  );
}

export function calculateMonthlySummary(
  transactions: readonly Pick<TransactionWithDetails, 'type' | 'amount'>[]
): MonthlySummary {
  let totalIncome = 0;
  let totalExpense = 0;

  for (const tx of transactions) {
    const amount = roundCurrency(tx.amount);
    if (tx.type === 'income') {
      totalIncome = roundCurrency(totalIncome + amount);
    } else if (tx.type === 'expense') {
      totalExpense = roundCurrency(totalExpense + amount);
    }
  }

  return {
    totalIncome,
    totalExpense,
    netCashflow: roundCurrency(totalIncome - totalExpense),
  };
}

export function groupTransactionsByDate(
  transactions: readonly TransactionWithDetails[]
): DailyTransactionGroup[] {
  const groupsMap = new Map<string, DailyTransactionGroup>();

  for (const tx of transactions) {
    let group = groupsMap.get(tx.date_str);
    if (!group) {
      group = {
        dateStr: tx.date_str,
        dayIncome: 0,
        dayExpense: 0,
        items: [],
      };
      groupsMap.set(tx.date_str, group);
    }

    const amount = roundCurrency(tx.amount);
    if (tx.type === 'income') {
      group.dayIncome = roundCurrency(group.dayIncome + amount);
    } else if (tx.type === 'expense') {
      group.dayExpense = roundCurrency(group.dayExpense + amount);
    }
    group.items.push(tx);
  }

  return Array.from(groupsMap.values());
}

function validateAndNormalizeTransactionInput(input: TransactionInput): {
  type: TransactionType;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  amount: number;
  title: string | null;
  note: string | null;
  mindful_tag: 'need' | 'want' | null;
  receipt_uri: string | null;
  date_str: string;
  timestamp: number;
} {
  const amount = roundCurrency(Math.abs(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Nominal transaksi harus lebih dari Rp 0.');
  }

  if (input.type === 'transfer') {
    if (!input.to_account_id) {
      throw new Error('Dompet tujuan wajib dipilih untuk transfer.');
    }
    if (input.to_account_id === input.account_id) {
      throw new Error('Dompet asal dan tujuan tidak boleh sama.');
    }
  }

  const trimmedTitle = input.title?.trim() || null;
  const trimmedNote = input.note?.trim() || null;

  return {
    type: input.type,
    account_id: input.account_id,
    to_account_id: input.type === 'transfer' ? input.to_account_id : null,
    category_id: input.type === 'transfer' ? null : input.category_id,
    amount,
    title: trimmedTitle,
    note: trimmedNote,
    mindful_tag: input.type === 'expense' ? (input.mindful_tag ?? null) : null,
    receipt_uri: input.receipt_uri ?? null,
    date_str: input.date_str,
    timestamp: input.timestamp ?? combineDateStrAndTime(input.date_str),
  };
}

/**
 * Mengubah saldo akun terkait secara deterministik.
 * `direction = 1` menerapkan efek transaksi; `direction = -1` membalikkan efek transaksi.
 */
export async function applyAccountBalanceDelta(
  db: SQLite.SQLiteDatabase,
  type: TransactionType,
  accountId: number,
  toAccountId: number | null,
  amount: number,
  direction: 1 | -1
): Promise<void> {
  const rounded = roundCurrency(Math.abs(amount));

  if (type === 'expense') {
    await db.runAsync(
      'UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ?;',
      roundCurrency(-rounded * direction),
      accountId
    );
    return;
  }

  if (type === 'income') {
    await db.runAsync(
      'UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ?;',
      roundCurrency(rounded * direction),
      accountId
    );
    return;
  }

  // Transfer: kurangi akun sumber, tambah akun tujuan
  await db.runAsync(
    'UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ?;',
    roundCurrency(-rounded * direction),
    accountId
  );
  if (toAccountId !== null) {
    await db.runAsync(
      'UPDATE accounts SET balance = ROUND(balance + ?, 2) WHERE id = ?;',
      roundCurrency(rounded * direction),
      toAccountId
    );
  }
}

export async function createTransaction(
  input: TransactionInput,
  db?: SQLite.SQLiteDatabase
): Promise<number> {
  const database = await resolveDb(db);
  const normalized = validateAndNormalizeTransactionInput(input);
  const createdAt = Date.now();
  let insertedId = 0;

  const externalUid = generateNalraUid('tx');

  await database.withTransactionAsync(async () => {
    const result = await database.runAsync(
      `INSERT INTO transactions (
         external_uid, type, account_id, to_account_id, category_id,
         amount, title, note, mindful_tag, receipt_uri, date_str, timestamp, created_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      externalUid,
      normalized.type,
      normalized.account_id,
      normalized.to_account_id,
      normalized.category_id,
      normalized.amount,
      normalized.title,
      normalized.note,
      normalized.mindful_tag,
      normalized.receipt_uri,
      normalized.date_str,
      normalized.timestamp,
      createdAt
    );

    insertedId = result.lastInsertRowId;

    await applyAccountBalanceDelta(
      database,
      normalized.type,
      normalized.account_id,
      normalized.to_account_id,
      normalized.amount,
      1
    );
  });

  return insertedId;
}

export async function updateTransaction(
  id: number,
  input: TransactionInput,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  const normalized = validateAndNormalizeTransactionInput(input);
  let oldReceiptToDelete: string | null = null;

  await database.withTransactionAsync(async () => {
    const existing = await database.getFirstAsync<{
      id: number;
      type: TransactionType;
      account_id: number;
      to_account_id: number | null;
      amount: number;
      receipt_uri: string | null;
    }>(
      'SELECT id, type, account_id, to_account_id, amount, receipt_uri FROM transactions WHERE id = ?;',
      id
    );

    if (!existing) {
      throw new Error('Transaksi tidak ditemukan.');
    }

    const prevReceipts = parseReceiptUris(existing.receipt_uri);
    const nextReceipts = new Set(parseReceiptUris(normalized.receipt_uri));
    const removedReceipts = prevReceipts.filter((u) => !nextReceipts.has(u));
    if (removedReceipts.length > 0) {
      oldReceiptToDelete = serializeReceiptUris(removedReceipts);
    }

    // Balikkan saldo transaksi lama sebelum menerapkan perubahan baru
    await applyAccountBalanceDelta(
      database,
      existing.type,
      existing.account_id,
      existing.to_account_id,
      existing.amount,
      -1
    );

    await database.runAsync(
      `UPDATE transactions
       SET type = ?,
           account_id = ?,
           to_account_id = ?,
           category_id = ?,
           amount = ?,
           title = ?,
           note = ?,
           mindful_tag = ?,
           receipt_uri = ?,
           date_str = ?,
           timestamp = ?
       WHERE id = ?;`,
      normalized.type,
      normalized.account_id,
      normalized.to_account_id,
      normalized.category_id,
      normalized.amount,
      normalized.title,
      normalized.note,
      normalized.mindful_tag,
      normalized.receipt_uri,
      normalized.date_str,
      normalized.timestamp,
      id
    );

    await applyAccountBalanceDelta(
      database,
      normalized.type,
      normalized.account_id,
      normalized.to_account_id,
      normalized.amount,
      1
    );
  });

  if (oldReceiptToDelete) {
    deleteReceiptImage(oldReceiptToDelete);
  }
}

export async function deleteTransaction(
  id: number,
  db?: SQLite.SQLiteDatabase
): Promise<boolean> {
  const database = await resolveDb(db);
  let deleted = false;
  let receiptToDelete: string | null = null;

  await database.withTransactionAsync(async () => {
    const existing = await database.getFirstAsync<{
      id: number;
      type: TransactionType;
      account_id: number;
      to_account_id: number | null;
      amount: number;
      receipt_uri: string | null;
    }>(
      'SELECT id, type, account_id, to_account_id, amount, receipt_uri FROM transactions WHERE id = ?;',
      id
    );

    if (!existing) {
      return;
    }

    receiptToDelete = existing.receipt_uri;

    await applyAccountBalanceDelta(
      database,
      existing.type,
      existing.account_id,
      existing.to_account_id,
      existing.amount,
      -1
    );

    await database.runAsync('DELETE FROM transactions WHERE id = ?;', id);
    deleted = true;
  });

  if (deleted && receiptToDelete) {
    deleteReceiptImage(receiptToDelete);
  }

  return deleted;
}

export interface TransactionTextSuggestions {
  titles: string[];
  notes: string[];
}

export async function getTransactionTextSuggestions(
  db?: SQLite.SQLiteDatabase
): Promise<TransactionTextSuggestions> {
  const database = await resolveDb(db);

  const [titleRows, noteRows] = await Promise.all([
    database.getAllAsync<{ text: string }>(
      `SELECT TRIM(title) AS text
       FROM transactions
       WHERE title IS NOT NULL AND TRIM(title) != ''
       GROUP BY LOWER(TRIM(title))
       ORDER BY MAX(timestamp) DESC, MAX(id) DESC
       LIMIT 60;`
    ),
    database.getAllAsync<{ text: string }>(
      `SELECT TRIM(note) AS text
       FROM transactions
       WHERE note IS NOT NULL AND TRIM(note) != ''
       GROUP BY LOWER(TRIM(note))
       ORDER BY MAX(timestamp) DESC, MAX(id) DESC
       LIMIT 60;`
    ),
  ]);

  return {
    titles: titleRows.map((r) => r.text),
    notes: noteRows.map((r) => r.text),
  };
}

async function getAppSetting(
  key: string,
  db?: SQLite.SQLiteDatabase
): Promise<string | null> {
  const database = await resolveDb(db);
  const row = await database.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?;',
    key
  );
  return row?.value ?? null;
}

async function setAppSetting(
  key: string,
  value: string,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const database = await resolveDb(db);
  await database.runAsync(
    `INSERT INTO app_settings (key, value)
     VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
    key,
    value
  );
}

const USE_SUB_CATEGORIES_KEY = 'use_sub_categories';

export async function getUseSubCategories(
  db?: SQLite.SQLiteDatabase
): Promise<boolean> {
  const value = await getAppSetting(USE_SUB_CATEGORIES_KEY, db);
  return value === '1';
}

export async function setUseSubCategoriesSetting(
  enabled: boolean,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  await setAppSetting(USE_SUB_CATEGORIES_KEY, enabled ? '1' : '0', db);
}

const THEME_MODE_KEY = 'theme_mode';

export async function getThemeMode(
  db?: SQLite.SQLiteDatabase
): Promise<ThemeMode> {
  const value = await getAppSetting(THEME_MODE_KEY, db);
  if (value === 'light' || value === 'dark' || value === 'system') {
    return value;
  }
  return 'system';
}

export async function setThemeModeSetting(
  mode: ThemeMode,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  await setAppSetting(THEME_MODE_KEY, mode, db);
}

const UPDATE_LAST_CHECKED_KEY = 'update_last_checked_at';
const UPDATE_DISMISSED_VERSION_KEY = 'update_dismissed_version';

export async function getUpdateCheckMeta(
  db?: SQLite.SQLiteDatabase
): Promise<{ lastCheckedAt: number; dismissedVersion: string | null }> {
  const [rawLastChecked, dismissedVersion] = await Promise.all([
    getAppSetting(UPDATE_LAST_CHECKED_KEY, db),
    getAppSetting(UPDATE_DISMISSED_VERSION_KEY, db),
  ]);
  const parsed = rawLastChecked ? Number.parseInt(rawLastChecked, 10) : 0;
  return {
    lastCheckedAt: Number.isFinite(parsed) ? parsed : 0,
    dismissedVersion: dismissedVersion?.trim() || null,
  };
}

export async function setUpdateLastCheckedAt(
  timestampMs: number,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  await setAppSetting(UPDATE_LAST_CHECKED_KEY, String(timestampMs), db);
}

export async function setDismissedUpdateVersion(
  version: string,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  await setAppSetting(UPDATE_DISMISSED_VERSION_KEY, version.trim(), db);
}

const DAILY_REMINDER_KEY = 'daily_reminder_settings';

export const DEFAULT_DAILY_REMINDER: DailyReminderSettings = {
  enabled: false,
  hour: 20,
  minute: 0,
};

export async function getDailyReminderSettings(
  db?: SQLite.SQLiteDatabase
): Promise<DailyReminderSettings> {
  const raw = await getAppSetting(DAILY_REMINDER_KEY, db);
  if (!raw) {
    return DEFAULT_DAILY_REMINDER;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<DailyReminderSettings>;
    const hour =
      typeof parsed.hour === 'number' &&
      Number.isInteger(parsed.hour) &&
      parsed.hour >= 0 &&
      parsed.hour <= 23
        ? parsed.hour
        : DEFAULT_DAILY_REMINDER.hour;
    const minute =
      typeof parsed.minute === 'number' &&
      Number.isInteger(parsed.minute) &&
      parsed.minute >= 0 &&
      parsed.minute <= 59
        ? parsed.minute
        : DEFAULT_DAILY_REMINDER.minute;
    return {
      enabled: Boolean(parsed.enabled),
      hour,
      minute,
    };
  } catch {
    return DEFAULT_DAILY_REMINDER;
  }
}

export async function setDailyReminderSettings(
  settings: DailyReminderSettings,
  db?: SQLite.SQLiteDatabase
): Promise<void> {
  const normalized: DailyReminderSettings = {
    enabled: Boolean(settings.enabled),
    hour: Math.min(23, Math.max(0, Math.round(settings.hour))),
    minute: Math.min(59, Math.max(0, Math.round(settings.minute))),
  };
  await setAppSetting(DAILY_REMINDER_KEY, JSON.stringify(normalized), db);
}

export async function hasTransactionsOnDate(
  dateStr: string,
  db?: SQLite.SQLiteDatabase
): Promise<boolean> {
  const database = await resolveDb(db);
  const row = await database.getFirstAsync<{ found: number }>(
    'SELECT 1 AS found FROM transactions WHERE date_str = ? LIMIT 1;',
    dateStr
  );
  return row !== null && row !== undefined;
}

export async function getAvailableTransactionYears(
  db?: SQLite.SQLiteDatabase
): Promise<number[]> {
  const database = await resolveDb(db);
  const rows = await database.getAllAsync<{ year_num: number }>(
    `SELECT DISTINCT CAST(substr(date_str, 1, 4) AS INTEGER) AS year_num
     FROM transactions
     WHERE length(date_str) >= 4
     ORDER BY year_num DESC;`
  );
  return rows
    .map((r) => r.year_num)
    .filter((y) => Number.isFinite(y) && y >= 2000 && y <= 2100);
}

function buildWrappedPersona(params: {
  totalTransactions: number;
  activeDays: number;
  totalIncome: number;
  totalExpense: number;
  savingRate: number | null;
}): { title: string; description: string; badge: string } {
  const { totalTransactions, activeDays, totalIncome, totalExpense, savingRate } =
    params;

  if (totalTransactions === 0) {
    return {
      badge: 'Lembar Baru',
      title: 'Awal Perjalanan',
      description: 'Setiap rupiah yang mulai dicatat hari ini jadi kompas tenang di tahun berikutnya.',
    };
  }
  if (savingRate !== null && savingRate >= 35) {
    return {
      badge: 'Surplus Kuat',
      title: 'Penjaga Tabungan',
      description:
        'Kamu berhasil menahan lebih dari sepertiga pemasukanmu. Ritme keuanganmu tenang dan terjaga.',
    };
  }
  if (activeDays >= 180) {
    return {
      badge: 'Paling Konsisten',
      title: 'Pencatat Disiplin',
      description:
        'Ratusan hari tercatat rapi sepanjang tahun. Kesadaran penuh seperti ini kunci arus kas sehat.',
    };
  }
  if (savingRate !== null && savingRate >= 10) {
    return {
      badge: 'Arus Sehat',
      title: 'Penyeimbang Arus',
      description:
        'Pemasukan dan pengeluaran tetap seimbang dengan ruang bernapas di akhir tahun.',
    };
  }
  if (totalExpense > totalIncome && totalIncome > 0) {
    return {
      badge: 'Tahun Berani',
      title: 'Penikmat Momen',
      description:
        'Tahun ini banyak pengalaman dan kebutuhan besar yang dilalui. Tahun depan saatnya menata ritme baru.',
    };
  }
  return {
    badge: 'Langkah Nyata',
    title: 'Penjelajah Rupiah',
    description:
      'Mencatat adalah langkah pertama memahami arah uang. Terus lanjutkan kebiasaan baik ini!',
  };
}

export async function getYearlyWrappedStats(
  year: number,
  db?: SQLite.SQLiteDatabase
): Promise<YearlyWrappedStats> {
  const database = await resolveDb(db);
  const yearPattern = `${year}-%`;
  const startDate = `${year}-01-01`;
  const endDate = `${year}-12-31`;

  const [
    totalsRow,
    monthlyRows,
    topCategories,
    biggestRow,
    expenseDatesRows,
  ] = await Promise.all([
    database.getFirstAsync<{
      tx_count: number;
      active_days: number;
      total_income: number | null;
      total_expense: number | null;
    }>(
      `SELECT
         COUNT(*) AS tx_count,
         COUNT(DISTINCT date_str) AS active_days,
         SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS total_income,
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expense
       FROM transactions
       WHERE date_str LIKE ?;`,
      yearPattern
    ),
    database.getAllAsync<{
      month_str: string;
      total_income: number;
      total_expense: number;
    }>(
      `SELECT
         substr(date_str, 1, 7) AS month_str,
         SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS total_income,
         SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS total_expense
       FROM transactions
       WHERE date_str LIKE ? AND type IN ('income', 'expense')
       GROUP BY substr(date_str, 1, 7);`,
      yearPattern
    ),
    getCategoryStatsByDateRange(startDate, endDate, 'expense', null, '', database),
    database.getFirstAsync<{
      title: string | null;
      note: string | null;
      category_name: string | null;
      date_str: string;
      amount: number;
    }>(
      `SELECT
         t.title,
         t.note,
         c.name AS category_name,
         t.date_str,
         t.amount
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.date_str LIKE ? AND t.type = 'expense'
       ORDER BY t.amount DESC, t.timestamp DESC
       LIMIT 1;`,
      yearPattern
    ),
    database.getAllAsync<{ date_str: string; amount: number }>(
      `SELECT date_str, amount
       FROM transactions
       WHERE date_str LIKE ? AND type = 'expense';`,
      yearPattern
    ),
  ]);

  const totalTransactions = totalsRow?.tx_count ?? 0;
  const activeDays = totalsRow?.active_days ?? 0;
  const totalIncome = roundCurrency(totalsRow?.total_income ?? 0);
  const totalExpense = roundCurrency(totalsRow?.total_expense ?? 0);
  const netCashflow = roundCurrency(totalIncome - totalExpense);
  const savingRate =
    totalIncome > 0 ? Math.round((netCashflow / totalIncome) * 100) : null;

  const monthlyMap = new Map<string, { income: number; expense: number }>();
  for (const row of monthlyRows) {
    monthlyMap.set(row.month_str, {
      income: roundCurrency(row.total_income ?? 0),
      expense: roundCurrency(row.total_expense ?? 0),
    });
  }

  const monthlyPoints: WrappedMonthlyPoint[] = [];
  for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
    const monthStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
    const entry = monthlyMap.get(monthStr);
    monthlyPoints.push({
      monthIndex,
      monthStr,
      totalIncome: entry?.income ?? 0,
      totalExpense: entry?.expense ?? 0,
    });
  }

  const activeExpenseMonths = monthlyPoints.filter((m) => m.totalExpense > 0);
  let mostExpensiveMonth: WrappedMonthlyPoint | null = null;
  let cheapestActiveMonth: WrappedMonthlyPoint | null = null;
  for (const m of activeExpenseMonths) {
    if (!mostExpensiveMonth || m.totalExpense > mostExpensiveMonth.totalExpense) {
      mostExpensiveMonth = m;
    }
    if (!cheapestActiveMonth || m.totalExpense < cheapestActiveMonth.totalExpense) {
      cheapestActiveMonth = m;
    }
  }
  if (
    mostExpensiveMonth &&
    cheapestActiveMonth &&
    mostExpensiveMonth.monthStr === cheapestActiveMonth.monthStr
  ) {
    cheapestActiveMonth = null;
  }

  const biggestExpense: WrappedHighlightTx | null = biggestRow
    ? {
        title:
          biggestRow.title?.trim() ||
          biggestRow.note?.trim() ||
          biggestRow.category_name?.trim() ||
          'Pengeluaran',
        categoryName: biggestRow.category_name?.trim() || null,
        dateStr: biggestRow.date_str,
        amount: roundCurrency(biggestRow.amount),
      }
    : null;

  const weekdayBuckets = Array.from({ length: 7 }, (_, dayIndex) => ({
    dayIndex,
    dayName: INDONESIAN_DAYS[dayIndex] ?? '',
    txCount: 0,
    totalExpense: 0,
  }));
  for (const row of expenseDatesRows) {
    const dayIdx = parseDateStr(row.date_str).getDay();
    const bucket = weekdayBuckets[dayIdx];
    if (bucket) {
      bucket.txCount += 1;
      bucket.totalExpense = roundCurrency(
        bucket.totalExpense + roundCurrency(row.amount)
      );
    }
  }
  const busiestWeekday: WrappedWeekdayStat | null =
    expenseDatesRows.length > 0
      ? weekdayBuckets.reduce((best, cur) =>
          cur.txCount > best.txCount ||
          (cur.txCount === best.txCount && cur.totalExpense > best.totalExpense)
            ? cur
            : best
        )
      : null;

  const persona = buildWrappedPersona({
    totalTransactions,
    activeDays,
    totalIncome,
    totalExpense,
    savingRate,
  });

  return {
    year,
    totalTransactions,
    activeDays,
    totalIncome,
    totalExpense,
    netCashflow,
    savingRate,
    topExpenseCategories: topCategories.slice(0, 3),
    monthlyPoints,
    mostExpensiveMonth,
    cheapestActiveMonth,
    biggestExpense,
    busiestWeekday,
    personaTitle: persona.title,
    personaDescription: persona.description,
    personaBadge: persona.badge,
  };
}
