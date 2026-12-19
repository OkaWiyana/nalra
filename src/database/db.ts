import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';
import type { AccountGroupType, CategoryType } from '../types/finance';
import { clearAllReceiptImages } from '../utils/receipt';

export const DATABASE_NAME = 'nalra.db';

interface Migration {
  version: number;
  up: string | ((db: SQLite.SQLiteDatabase) => Promise<void>);
}

interface SeedAccountGroup {
  name: string;
  type: AccountGroupType;
  order_seq: number;
  external_uid: string;
}

interface SeedCategory {
  name: string;
  type: CategoryType;
  icon: string;
  order_seq: number;
  external_uid: string;
  children?: ReadonlyArray<{
    name: string;
    icon: string;
    order_seq: number;
    external_uid: string;
  }>;
}

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    up: `
      CREATE TABLE IF NOT EXISTS account_groups (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('asset', 'liability')),
        order_seq INTEGER NOT NULL DEFAULT 0,
        external_uid TEXT UNIQUE
      );

      CREATE TABLE IF NOT EXISTS accounts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_id INTEGER NOT NULL,
        name TEXT NOT NULL,
        balance INTEGER NOT NULL DEFAULT 0,
        initial_balance INTEGER NOT NULL DEFAULT 0,
        currency TEXT NOT NULL DEFAULT 'IDR',
        note TEXT,
        order_seq INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        external_uid TEXT UNIQUE,
        FOREIGN KEY (group_id) REFERENCES account_groups(id) ON DELETE RESTRICT
      );

      CREATE TABLE IF NOT EXISTS categories (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        parent_id INTEGER,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
        icon TEXT NOT NULL DEFAULT 'Tag',
        order_seq INTEGER NOT NULL DEFAULT 0,
        is_deleted INTEGER NOT NULL DEFAULT 0,
        sub_enabled INTEGER NOT NULL DEFAULT 0,
        external_uid TEXT UNIQUE,
        FOREIGN KEY (parent_id) REFERENCES categories(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        external_uid TEXT UNIQUE,
        type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'transfer')),
        account_id INTEGER NOT NULL,
        to_account_id INTEGER,
        category_id INTEGER,
        amount INTEGER NOT NULL,
        title TEXT,
        note TEXT,
        mindful_tag TEXT CHECK (mindful_tag IN ('need', 'want') OR mindful_tag IS NULL),
        receipt_uri TEXT,
        date_str TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE,
        FOREIGN KEY (to_account_id) REFERENCES accounts(id) ON DELETE SET NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS budgets (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        category_id INTEGER,
        amount INTEGER NOT NULL,
        month_str TEXT NOT NULL,
        period TEXT NOT NULL DEFAULT 'monthly' CHECK (period IN ('monthly', 'yearly')),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
        UNIQUE (category_id, month_str, period)
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_budgets_overall_unique
        ON budgets(month_str, period)
        WHERE category_id IS NULL;

      CREATE INDEX IF NOT EXISTS idx_accounts_group_id ON accounts(group_id);
      CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON categories(parent_id);
      CREATE INDEX IF NOT EXISTS idx_categories_type ON categories(type);
      CREATE INDEX IF NOT EXISTS idx_transactions_date_str ON transactions(date_str);
      CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions(timestamp DESC);
      CREATE INDEX IF NOT EXISTS idx_transactions_account_id ON transactions(account_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_category_id ON transactions(category_id);
      CREATE INDEX IF NOT EXISTS idx_budgets_month_str ON budgets(month_str);
    `,
  },
  {
    version: 2,
    up: async (db) => {
      const cols = await getTableColumns(db, 'transactions');
      if (!cols.has('receipt_uri')) {
        await db.execAsync('ALTER TABLE transactions ADD COLUMN receipt_uri TEXT;');
      }
    },
  },
  {
    version: 3,
    up: async (db) => {
      // Perbaiki tipe kategori impor Realbyte yang sebelumnya terbalik (0=income, 1=expense)
      const stats = await db.getFirstAsync<{
        mismatch_count: number;
        match_count: number;
      }>(
        `SELECT
           SUM(CASE WHEN t.type != c.type THEN 1 ELSE 0 END) AS mismatch_count,
           SUM(CASE WHEN t.type = c.type THEN 1 ELSE 0 END) AS match_count
         FROM transactions t
         INNER JOIN categories c ON c.id = t.category_id
         WHERE t.type IN ('expense', 'income')
           AND c.external_uid IS NOT NULL
           AND c.external_uid NOT LIKE 'nalra:seed:%';`
      );

      if ((stats?.mismatch_count ?? 0) > (stats?.match_count ?? 0)) {
        await db.execAsync(
          `UPDATE categories
           SET type = CASE WHEN type = 'expense' THEN 'income' ELSE 'expense' END
           WHERE external_uid IS NOT NULL
             AND external_uid NOT LIKE 'nalra:seed:%';`
        );
      }
    },
  },
  {
    version: 4,
    up: `
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `,
  },
  {
    version: 5,
    up: async (db) => {
      const cols = await getTableColumns(db, 'categories');
      if (!cols.has('sub_enabled')) {
        await db.execAsync(
          'ALTER TABLE categories ADD COLUMN sub_enabled INTEGER NOT NULL DEFAULT 0;'
        );
      }
    },
  },
  {
    version: 6,
    up: async (db) => {
      await ensureAllExternalUids(db);
    },
  },
  {
    version: 7,
    up: async (db) => {
      // Pulihkan grup bawaan (seperti E-Wallet) jika terhapus oleh impor .mmbak sebelumnya,
      // tanpa menduplikasi grup bernama sama yang sudah ada.
      for (const group of DEFAULT_ACCOUNT_GROUPS) {
        const existing = await db.getFirstAsync<{ id: number }>(
          `SELECT id FROM account_groups
           WHERE external_uid = ? OR LOWER(TRIM(name)) = LOWER(TRIM(?))
           LIMIT 1;`,
          group.external_uid,
          group.name
        );
        if (!existing) {
          await db.runAsync(
            `INSERT INTO account_groups (name, type, order_seq, external_uid)
             VALUES (?, ?, ?, ?);`,
            group.name,
            group.type,
            group.order_seq,
            group.external_uid
          );
        }
      }
    },
  },
  {
    version: 8,
    up: async (db) => {
      // Hapus awalan "basedata." dari hasil impor Money+ tanpa menerjemahkan bahasa aslinya
      const stripBasedata = (raw: string): string =>
        raw
          .trim()
          .slice('basedata.'.length)
          .replace(/[_-]+/g, ' ')
          .trim()
          .replace(/\b\w/g, (ch) => ch.toUpperCase());

      const txRows = await db.getAllAsync<{ id: number; title: string }>(
        "SELECT id, title FROM transactions WHERE LOWER(title) LIKE 'basedata.%';"
      );
      for (const row of txRows) {
        const cleaned = stripBasedata(row.title);
        if (cleaned && cleaned !== row.title) {
          await db.runAsync(
            'UPDATE transactions SET title = ? WHERE id = ?;',
            cleaned,
            row.id
          );
        }
      }

      const catRows = await db.getAllAsync<{ id: number; name: string }>(
        "SELECT id, name FROM categories WHERE LOWER(name) LIKE 'basedata.%';"
      );
      for (const row of catRows) {
        const cleaned = stripBasedata(row.name);
        if (cleaned && cleaned !== row.name) {
          await db.runAsync(
            'UPDATE categories SET name = ? WHERE id = ?;',
            cleaned,
            row.id
          );
        }
      }
    },
  },
  {
    version: 9,
    up: async (db) => {
      // Kembalikan nama hasil impor Money+ yang sebelumnya sempat diterjemahkan otomatis ke Bahasa Indonesia
      // (hanya menyentuh baris berawalan external_uid "moneyplus:", tidak menyentuh "Bunga" atau data manual)
      const revertPairs: ReadonlyArray<[string, string]> = [
        ['Tempat Tinggal', 'Residential'],
        ['Hadiah', 'Gift'],
        ['Komunikasi', 'Communication'],
        ['Hiburan', 'Recreation'],
        ['Kesehatan', 'Medical'],
        ['Pajak', 'Tax'],
        ['Pendidikan', 'Education'],
        ['Sosial', 'Social'],
        ['Gaji', 'Wage'],
        ['Kerja Sampingan', 'Parttime Job'],
        ['Investasi', 'Investment'],
      ];

      for (const [indo, eng] of revertPairs) {
        await db.runAsync(
          `UPDATE transactions
           SET title = ?
           WHERE external_uid LIKE 'moneyplus:%' AND title = ?;`,
          eng,
          indo
        );
        await db.runAsync(
          `UPDATE categories
           SET name = ?
           WHERE external_uid LIKE 'moneyplus:%' AND name = ?;`,
          eng,
          indo
        );
      }
    },
  },
];

const DEVICE_INSTALL_ID_KEY = 'device_install_id';

function createRandomInstallId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Memastikan seluruh baris data lokal memiliki `external_uid` yang stabil & unik per perangkat
 * agar proses gabung/sinkron cadangan antar-HP tidak menimbulkan duplikasi atau tabrakan ID.
 */
export async function ensureAllExternalUids(
  db: SQLite.SQLiteDatabase
): Promise<void> {
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_settings WHERE key = ?;',
    DEVICE_INSTALL_ID_KEY
  );
  let deviceId = row?.value?.trim() || '';
  if (!deviceId) {
    deviceId = createRandomInstallId();
    await db.runAsync(
      `INSERT INTO app_settings (key, value)
       VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value;`,
      DEVICE_INSTALL_ID_KEY,
      deviceId
    );
  }

  const safePrefix = deviceId.replace(/[^a-zA-Z0-9_-]/g, '');
  await db.execAsync(`
    UPDATE account_groups SET external_uid = 'nalra:${safePrefix}:grp:' || id WHERE external_uid IS NULL OR TRIM(external_uid) = '';
    UPDATE accounts SET external_uid = 'nalra:${safePrefix}:acc:' || id WHERE external_uid IS NULL OR TRIM(external_uid) = '';
    UPDATE categories SET external_uid = 'nalra:${safePrefix}:cat:' || id WHERE external_uid IS NULL OR TRIM(external_uid) = '';
    UPDATE transactions SET external_uid = 'nalra:${safePrefix}:tx:' || id WHERE external_uid IS NULL OR TRIM(external_uid) = '';
  `);
}

const DEFAULT_ACCOUNT_GROUPS: readonly SeedAccountGroup[] = [
  { name: 'Tunai', type: 'asset', order_seq: 1, external_uid: 'nalra:seed:group:tunai' },
  { name: 'Bank', type: 'asset', order_seq: 2, external_uid: 'nalra:seed:group:bank' },
  { name: 'E-Wallet', type: 'asset', order_seq: 3, external_uid: 'nalra:seed:group:ewallet' },
  { name: 'Tabungan', type: 'asset', order_seq: 4, external_uid: 'nalra:seed:group:tabungan' },
  { name: 'Kartu', type: 'asset', order_seq: 5, external_uid: 'nalra:seed:group:kartu' },
  { name: 'Investasi', type: 'asset', order_seq: 6, external_uid: 'nalra:seed:group:investasi' },
  { name: 'Pinjaman', type: 'liability', order_seq: 7, external_uid: 'nalra:seed:group:pinjaman' },
];

const DEFAULT_CATEGORIES: readonly SeedCategory[] = [
  // Kategori Pengeluaran dasar (minimalis, bebas ditambah/ubah pengguna)
  {
    name: 'Makanan',
    type: 'expense',
    icon: 'Utensils',
    order_seq: 1,
    external_uid: 'nalra:seed:cat:expense:food',
  },
  {
    name: 'Transportasi',
    type: 'expense',
    icon: 'Car',
    order_seq: 2,
    external_uid: 'nalra:seed:cat:expense:transport',
  },
  {
    name: 'Belanja',
    type: 'expense',
    icon: 'ShoppingBag',
    order_seq: 3,
    external_uid: 'nalra:seed:cat:expense:shopping',
  },
  {
    name: 'Tagihan',
    type: 'expense',
    icon: 'Receipt',
    order_seq: 4,
    external_uid: 'nalra:seed:cat:expense:bills',
  },
  {
    name: 'Lainnya',
    type: 'expense',
    icon: 'MoreHorizontal',
    order_seq: 5,
    external_uid: 'nalra:seed:cat:expense:other',
  },

  // Kategori Pemasukan dasar (terpisah dari Pengeluaran)
  {
    name: 'Gaji',
    type: 'income',
    icon: 'Wallet',
    order_seq: 1,
    external_uid: 'nalra:seed:cat:income:salary',
  },
  {
    name: 'Bonus',
    type: 'income',
    icon: 'Gift',
    order_seq: 2,
    external_uid: 'nalra:seed:cat:income:bonus',
  },
  {
    name: 'Lainnya',
    type: 'income',
    icon: 'MoreHorizontal',
    order_seq: 3,
    external_uid: 'nalra:seed:cat:income:other',
  },
];

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function runExclusiveOrStandardTx(
  db: SQLite.SQLiteDatabase,
  task: (txDb: SQLite.SQLiteDatabase) => Promise<void>
): Promise<void> {
  if (Platform.OS !== 'web') {
    await db.withExclusiveTransactionAsync(async (txn) => {
      await task(txn);
    });
    return;
  }

  await db.withTransactionAsync(async () => {
    await task(db);
  });
}

const EXPECTED_TABLE_COLUMNS: Record<string, readonly string[]> = {
  account_groups: ['id', 'name', 'type', 'order_seq', 'external_uid'],
  accounts: [
    'id',
    'group_id',
    'name',
    'balance',
    'initial_balance',
    'currency',
    'note',
    'order_seq',
    'is_archived',
    'external_uid',
  ],
  categories: [
    'id',
    'parent_id',
    'name',
    'type',
    'icon',
    'order_seq',
    'is_deleted',
    'sub_enabled',
    'external_uid',
  ],
  transactions: [
    'id',
    'external_uid',
    'type',
    'account_id',
    'to_account_id',
    'category_id',
    'amount',
    'title',
    'note',
    'mindful_tag',
    'receipt_uri',
    'date_str',
    'timestamp',
    'created_at',
  ],
  budgets: [
    'id',
    'category_id',
    'amount',
    'month_str',
    'period',
    'created_at',
    'updated_at',
  ],
};

async function getTableColumns(
  db: SQLite.SQLiteDatabase,
  tableName: string
): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ name: string }>(
    `PRAGMA table_info(${tableName});`
  );
  return new Set(rows.map((r) => r.name));
}

async function getSafeRowCount(
  db: SQLite.SQLiteDatabase,
  tableName: string
): Promise<number> {
  try {
    const row = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) AS count FROM ${tableName};`
    );
    return row?.count ?? 0;
  } catch {
    return 0;
  }
}

async function ensureSchemaCompatibility(
  db: SQLite.SQLiteDatabase
): Promise<void> {
  const existingTableRows = await db.getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table';"
  );
  const existingTables = new Set(existingTableRows.map((r) => r.name));

  let hasMissingColumn = false;
  const missingByTable = new Map<string, string[]>();

  for (const [tableName, expectedCols] of Object.entries(EXPECTED_TABLE_COLUMNS)) {
    if (!existingTables.has(tableName)) {
      continue;
    }
    const existingCols = await getTableColumns(db, tableName);
    const missing = expectedCols.filter((col) => !existingCols.has(col));
    if (missing.length > 0) {
      hasMissingColumn = true;
      missingByTable.set(tableName, missing);
    }
  }

  if (!hasMissingColumn) {
    return;
  }

  const existingAccounts = existingTables.has('accounts')
    ? await getSafeRowCount(db, 'accounts')
    : 0;
  const existingTransactions = existingTables.has('transactions')
    ? await getSafeRowCount(db, 'transactions')
    : 0;

  // Jika database lama masih kosong, hapus tabel lama agar migrasi membangun ulang skema bersih
  if (existingAccounts === 0 && existingTransactions === 0) {
    await runExclusiveOrStandardTx(db, async (txDb) => {
      await txDb.execAsync(`
        DROP TABLE IF EXISTS budgets;
        DROP TABLE IF EXISTS transactions;
        DROP TABLE IF EXISTS accounts;
        DROP TABLE IF EXISTS categories;
        DROP TABLE IF EXISTS account_groups;
        PRAGMA user_version = 0;
      `);
    });
    return;
  }

  // Jika sudah ada data, tambahkan kolom yang hilang tanpa menghapus data pengguna
  const fallbackAddStatements: Record<string, Record<string, string>> = {
    account_groups: {
      type: "ALTER TABLE account_groups ADD COLUMN type TEXT NOT NULL DEFAULT 'asset';",
      order_seq: 'ALTER TABLE account_groups ADD COLUMN order_seq INTEGER NOT NULL DEFAULT 0;',
      external_uid: 'ALTER TABLE account_groups ADD COLUMN external_uid TEXT;',
    },
    accounts: {
      group_id: 'ALTER TABLE accounts ADD COLUMN group_id INTEGER NOT NULL DEFAULT 1;',
      balance: 'ALTER TABLE accounts ADD COLUMN balance INTEGER NOT NULL DEFAULT 0;',
      initial_balance: 'ALTER TABLE accounts ADD COLUMN initial_balance INTEGER NOT NULL DEFAULT 0;',
      currency: "ALTER TABLE accounts ADD COLUMN currency TEXT NOT NULL DEFAULT 'IDR';",
      note: 'ALTER TABLE accounts ADD COLUMN note TEXT;',
      order_seq: 'ALTER TABLE accounts ADD COLUMN order_seq INTEGER NOT NULL DEFAULT 0;',
      is_archived: 'ALTER TABLE accounts ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0;',
      external_uid: 'ALTER TABLE accounts ADD COLUMN external_uid TEXT;',
    },
    categories: {
      parent_id: 'ALTER TABLE categories ADD COLUMN parent_id INTEGER;',
      type: "ALTER TABLE categories ADD COLUMN type TEXT NOT NULL DEFAULT 'expense';",
      icon: "ALTER TABLE categories ADD COLUMN icon TEXT NOT NULL DEFAULT 'Tag';",
      order_seq: 'ALTER TABLE categories ADD COLUMN order_seq INTEGER NOT NULL DEFAULT 0;',
      is_deleted: 'ALTER TABLE categories ADD COLUMN is_deleted INTEGER NOT NULL DEFAULT 0;',
      sub_enabled: 'ALTER TABLE categories ADD COLUMN sub_enabled INTEGER NOT NULL DEFAULT 0;',
      external_uid: 'ALTER TABLE categories ADD COLUMN external_uid TEXT;',
    },
    transactions: {
      external_uid: 'ALTER TABLE transactions ADD COLUMN external_uid TEXT;',
      type: "ALTER TABLE transactions ADD COLUMN type TEXT NOT NULL DEFAULT 'expense';",
      account_id: 'ALTER TABLE transactions ADD COLUMN account_id INTEGER NOT NULL DEFAULT 1;',
      to_account_id: 'ALTER TABLE transactions ADD COLUMN to_account_id INTEGER;',
      category_id: 'ALTER TABLE transactions ADD COLUMN category_id INTEGER;',
      amount: 'ALTER TABLE transactions ADD COLUMN amount INTEGER NOT NULL DEFAULT 0;',
      title: 'ALTER TABLE transactions ADD COLUMN title TEXT;',
      note: 'ALTER TABLE transactions ADD COLUMN note TEXT;',
      mindful_tag: 'ALTER TABLE transactions ADD COLUMN mindful_tag TEXT;',
      receipt_uri: 'ALTER TABLE transactions ADD COLUMN receipt_uri TEXT;',
      date_str: "ALTER TABLE transactions ADD COLUMN date_str TEXT NOT NULL DEFAULT '1970-01-01';",
      timestamp: 'ALTER TABLE transactions ADD COLUMN timestamp INTEGER NOT NULL DEFAULT 0;',
      created_at: 'ALTER TABLE transactions ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;',
    },
    budgets: {
      category_id: 'ALTER TABLE budgets ADD COLUMN category_id INTEGER;',
      amount: 'ALTER TABLE budgets ADD COLUMN amount INTEGER NOT NULL DEFAULT 0;',
      month_str: "ALTER TABLE budgets ADD COLUMN month_str TEXT NOT NULL DEFAULT '1970-01';",
      period: "ALTER TABLE budgets ADD COLUMN period TEXT NOT NULL DEFAULT 'monthly';",
      created_at: 'ALTER TABLE budgets ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0;',
      updated_at: 'ALTER TABLE budgets ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;',
    },
  };

  await runExclusiveOrStandardTx(db, async (txDb) => {
    for (const [tableName, missingCols] of missingByTable.entries()) {
      const statements = fallbackAddStatements[tableName];
      if (!statements) {
        continue;
      }
      for (const col of missingCols) {
        const sql = statements[col];
        if (sql) {
          await txDb.execAsync(sql);
        }
      }
    }

    if (missingByTable.get('accounts')?.includes('group_id')) {
      const groupCount = await txDb.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM account_groups;'
      );
      if ((groupCount?.count ?? 0) === 0) {
        await txDb.runAsync(
          `INSERT OR IGNORE INTO account_groups (id, name, type, order_seq, external_uid)
           VALUES (1, 'Tunai', 'asset', 1, 'nalra:seed:group:tunai');`
        );
      }
    }
  });
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  try {
    await db.execAsync('PRAGMA journal_mode = WAL;');
  } catch (walError) {
    console.warn('[Nalra DB] WAL mode skipped:', walError);
  }

  const versionRow = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const currentVersion = versionRow?.user_version ?? 0;

  for (const migration of MIGRATIONS) {
    if (migration.version > currentVersion) {
      await runExclusiveOrStandardTx(db, async (txDb) => {
        if (typeof migration.up === 'string') {
          await txDb.execAsync(migration.up);
        } else {
          await migration.up(txDb);
        }
        await txDb.execAsync(`PRAGMA user_version = ${migration.version};`);
      });
    }
  }
}

/**
 * Mengisi grup akun default dan kategori dasar hanya jika database masih kosong.
 */
export async function seedInitialData(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const groupCountRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM account_groups;'
  );
  const categoryCountRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM categories;'
  );

  const isEmpty =
    (groupCountRow?.count ?? 0) === 0 && (categoryCountRow?.count ?? 0) === 0;

  if (!isEmpty) {
    return false;
  }

  await runExclusiveOrStandardTx(db, async (txDb) => {
    for (const group of DEFAULT_ACCOUNT_GROUPS) {
      await txDb.runAsync(
        `INSERT OR IGNORE INTO account_groups (name, type, order_seq, external_uid)
         VALUES (?, ?, ?, ?);`,
        group.name,
        group.type,
        group.order_seq,
        group.external_uid
      );
    }

    for (const category of DEFAULT_CATEGORIES) {
      const insertParentResult = await txDb.runAsync(
        `INSERT OR IGNORE INTO categories (parent_id, name, type, icon, order_seq, is_deleted, external_uid)
         VALUES (NULL, ?, ?, ?, ?, 0, ?);`,
        category.name,
        category.type,
        category.icon,
        category.order_seq,
        category.external_uid
      );

      let parentId = insertParentResult.lastInsertRowId;
      if (parentId === 0) {
        const existingParent = await txDb.getFirstAsync<{ id: number }>(
          'SELECT id FROM categories WHERE external_uid = ?;',
          category.external_uid
        );
        parentId = existingParent?.id ?? 0;
      }

      if (category.children && parentId > 0) {
        for (const child of category.children) {
          await txDb.runAsync(
            `INSERT OR IGNORE INTO categories (parent_id, name, type, icon, order_seq, is_deleted, external_uid)
             VALUES (?, ?, ?, ?, ?, 0, ?);`,
            parentId,
            child.name,
            category.type,
            child.icon,
            child.order_seq,
            child.external_uid
          );
        }
      }
    }
  });

  return true;
}

/**
 * Membuka `nalra.db`, menjalankan migrasi skema, dan melakukan seeder awal jika kosong.
 * Aman dipanggil berkali-kali secara bersamaan (idempoten).
 */
export async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) {
    return dbInstance;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
    try {
      await ensureSchemaCompatibility(db);
      await runMigrations(db);
      await seedInitialData(db);
      dbInstance = db;
      return db;
    } catch (error) {
      console.error('[Nalra DB] initDatabase failed:', error);
      await db.closeAsync().catch(() => undefined);
      throw error;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

/**
 * Mengembalikan instance database yang sudah diinisialisasi.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  return initDatabase();
}

/**
 * Menghapus seluruh struktur dan data lokal (transaksi, akun, kategori, grup, anggaran)
 * secara transaksional, lalu menginisialisasi ulang database bersih jika diminta.
 */
export async function resetDatabase(reseedDefaults = true): Promise<void> {
  await closeDatabase();

  let deletedFile = false;
  try {
    await SQLite.deleteDatabaseAsync(DATABASE_NAME);
    deletedFile = true;
  } catch (deleteError) {
    console.warn(
      '[Nalra DB] deleteDatabaseAsync failed, falling back to DROP TABLE:',
      deleteError
    );
  }

  if (!deletedFile) {
    const rawDb = await SQLite.openDatabaseAsync(DATABASE_NAME);
    try {
      await runExclusiveOrStandardTx(rawDb, async (txDb) => {
        await txDb.execAsync(`
          DROP TABLE IF EXISTS app_settings;
          DROP TABLE IF EXISTS budgets;
          DROP TABLE IF EXISTS transactions;
          DROP TABLE IF EXISTS accounts;
          DROP TABLE IF EXISTS categories;
          DROP TABLE IF EXISTS account_groups;
          PRAGMA user_version = 0;
        `);
      });
    } finally {
      await rawDb.closeAsync().catch(() => undefined);
    }
  }

  clearAllReceiptImages();

  if (reseedDefaults) {
    await initDatabase();
  }
}

/**
 * Menutup koneksi database aktif (berguna saat ekspor atau reset database).
 */
export async function closeDatabase(): Promise<void> {
  if (initPromise) {
    await initPromise.catch(() => undefined);
  }
  if (dbInstance) {
    const current = dbInstance;
    dbInstance = null;
    await current.closeAsync();
  }
}
