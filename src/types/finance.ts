export type AccountGroupType = 'asset' | 'liability';

export type CategoryType = 'expense' | 'income';

export type TransactionType = 'expense' | 'income' | 'transfer';

export type MindfulTag = 'need' | 'want';

export type BudgetPeriod = 'monthly' | 'yearly';

export type StatsPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface DailyReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

export interface WrappedMonthlyPoint {
  monthIndex: number;
  monthStr: string;
  totalIncome: number;
  totalExpense: number;
}

export interface WrappedHighlightTx {
  title: string;
  categoryName: string | null;
  dateStr: string;
  amount: number;
}

export interface WrappedWeekdayStat {
  dayIndex: number;
  dayName: string;
  txCount: number;
  totalExpense: number;
}

export interface YearlyWrappedStats {
  year: number;
  totalTransactions: number;
  activeDays: number;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  savingRate: number | null;
  topExpenseCategories: CategoryStatItem[];
  monthlyPoints: WrappedMonthlyPoint[];
  mostExpensiveMonth: WrappedMonthlyPoint | null;
  cheapestActiveMonth: WrappedMonthlyPoint | null;
  biggestExpense: WrappedHighlightTx | null;
  busiestWeekday: WrappedWeekdayStat | null;
  personaTitle: string;
  personaDescription: string;
  personaBadge: string;
}

export interface AccountGroup {
  id: number;
  name: string;
  type: AccountGroupType;
  order_seq: number;
  external_uid: string | null;
}

export interface AccountGroupInput {
  name: string;
  type: AccountGroupType;
}

export interface AccountGroupUpdateInput {
  name: string;
  type: AccountGroupType;
}

export interface Account {
  id: number;
  group_id: number;
  name: string;
  balance: number;
  initial_balance: number;
  currency: string;
  note: string | null;
  order_seq: number;
  is_archived: number;
  external_uid: string | null;
}

export interface AccountWithGroup extends Account {
  group_name: string;
  group_type: AccountGroupType;
}

export interface Category {
  id: number;
  parent_id: number | null;
  name: string;
  type: CategoryType;
  icon: string;
  order_seq: number;
  is_deleted: number;
  sub_enabled: number;
  external_uid: string | null;
}

export interface CategoryInput {
  name: string;
  type: CategoryType;
  icon: string;
  parent_id?: number | null;
  sub_enabled?: boolean | number;
}

export interface CategoryUpdateInput {
  name: string;
  icon: string;
  parent_id?: number | null;
  sub_enabled?: boolean | number;
}

export interface Transaction {
  id: number;
  external_uid: string | null;
  type: TransactionType;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  amount: number;
  title: string | null;
  note: string | null;
  mindful_tag: MindfulTag | null;
  receipt_uri: string | null;
  date_str: string;
  timestamp: number;
  created_at: number;
}

export interface TransactionWithDetails extends Transaction {
  account_name: string;
  to_account_name: string | null;
  category_name: string | null;
  category_icon: string | null;
  parent_category_name: string | null;
  parent_sub_enabled?: number | null;
}

export interface TransactionInput {
  type: TransactionType;
  account_id: number;
  to_account_id: number | null;
  category_id: number | null;
  amount: number;
  title: string | null;
  note: string | null;
  mindful_tag?: MindfulTag | null;
  receipt_uri?: string | null;
  date_str: string;
  timestamp?: number;
}

export interface DailyTransactionGroup {
  dateStr: string;
  dayIncome: number;
  dayExpense: number;
  items: TransactionWithDetails[];
}

export interface MonthlySummary {
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
}

export interface MonthlyBreakdownItem {
  monthStr: string;
  monthIndex: number;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
}

export interface WeeklyBreakdownItem {
  weekNumber: number;
  label: string;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
}

export interface Budget {
  id: number;
  category_id: number | null;
  amount: number;
  month_str: string;
  period: BudgetPeriod;
  created_at: number;
  updated_at: number;
}

export interface AccountInput {
  group_id: number;
  name: string;
  initial_balance?: number;
  note?: string | null;
}

export interface AccountUpdateInput {
  group_id: number;
  name: string;
  balance: number;
  note?: string | null;
}

export interface CategoryStatItem {
  categoryId: number | null;
  categoryName: string;
  categoryIcon: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
  color: string;
}

export interface BalanceSummary {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
}

export interface MmbakImportSummary {
  groupsImported: number;
  accountsImported: number;
  categoriesImported: number;
  transactionsImported: number;
  transactionsSkipped: number;
}

export type NalraRestoreMode = 'replace' | 'merge';

export interface NalraBackupReceiptAsset {
  path: string;
  base64: string;
}

export interface NalraBackupPackage {
  format: 'nalra-backup';
  schemaVersion: number;
  appVersion: string;
  exportedAt: number;
  data: {
    accountGroups: AccountGroup[];
    accounts: Account[];
    categories: Category[];
    transactions: Transaction[];
    appSettings: Array<{ key: string; value: string }>;
  };
  receipts: NalraBackupReceiptAsset[];
}

export interface NalraRestoreSummary {
  mode: NalraRestoreMode;
  sourceFormat: 'nalra' | 'db';
  groupsImported: number;
  accountsImported: number;
  categoriesImported: number;
  transactionsImported: number;
  transactionsSkipped: number;
  receiptsRestored: number;
}
