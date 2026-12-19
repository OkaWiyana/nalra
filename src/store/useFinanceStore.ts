import { create } from 'zustand';
import { initDatabase, resetDatabase } from '../database/db';
import {
  archiveAccount,
  calculateBalanceSummary,
  calculateMonthlySummary,
  createAccount,
  createAccountGroup,
  createCategory,
  createTransaction,
  deleteAccountGroup,
  deleteAccountPermanently,
  deleteCategory,
  deleteTransaction,
  DEFAULT_DAILY_REMINDER,
  getAccountGroups,
  getAccounts,
  getCategories,
  getDailyReminderSettings,
  getThemeMode,
  getTransactionsByMonth,
  getUseSubCategories,
  setDailyReminderSettings,
  setThemeModeSetting,
  setUseSubCategoriesSetting,
  updateAccount,
  updateAccountGroup,
  updateCategory,
  updateTransaction,
} from '../database/queries';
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
  CategoryUpdateInput,
  DailyReminderSettings,
  MonthlySummary,
  ThemeMode,
  TransactionInput,
  TransactionWithDetails,
} from '../types/finance';
import { syncDailyReminder } from '../services/reminderService';
import { shiftMonth, toMonthStr } from '../utils/date';

export interface FinanceState {
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  resetVersion: number;
  selectedMonth: string;
  accountGroups: AccountGroup[];
  accounts: AccountWithGroup[];
  archivedAccounts: AccountWithGroup[];
  categories: Category[];
  useSubCategories: boolean;
  themeMode: ThemeMode;
  dailyReminder: DailyReminderSettings;
  transactions: TransactionWithDetails[];
  monthlySummary: MonthlySummary;
  balanceSummary: BalanceSummary;
  initialize: () => Promise<void>;
  setSelectedMonth: (monthStr: string) => Promise<void>;
  stepSelectedMonth: (deltaMonths: number) => Promise<void>;
  loadAccounts: () => Promise<void>;
  loadCategories: () => Promise<void>;
  loadTransactionsForMonth: (monthStr?: string) => Promise<void>;
  addAccountGroup: (input: AccountGroupInput) => Promise<number>;
  editAccountGroup: (id: number, input: AccountGroupUpdateInput) => Promise<void>;
  removeAccountGroup: (id: number) => Promise<void>;
  addAccount: (input: AccountInput) => Promise<number>;
  editAccount: (id: number, input: AccountUpdateInput) => Promise<void>;
  archiveAccountById: (id: number, isArchived?: boolean) => Promise<void>;
  removeAccountPermanently: (id: number) => Promise<void>;
  addCategory: (input: CategoryInput) => Promise<number>;
  editCategory: (id: number, input: CategoryUpdateInput) => Promise<void>;
  removeCategory: (id: number) => Promise<void>;
  setUseSubCategories: (enabled: boolean) => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setDailyReminder: (settings: DailyReminderSettings) => Promise<void>;
  addTransaction: (input: TransactionInput) => Promise<number>;
  editTransaction: (id: number, input: TransactionInput) => Promise<void>;
  removeTransaction: (id: number) => Promise<void>;
  resetAllData: () => Promise<void>;
  refreshAll: () => Promise<void>;
  clearError: () => void;
}

const INITIAL_BALANCE_SUMMARY: BalanceSummary = {
  totalAssets: 0,
  totalLiabilities: 0,
  netWorth: 0,
};

const INITIAL_MONTHLY_SUMMARY: MonthlySummary = {
  totalIncome: 0,
  totalExpense: 0,
  netCashflow: 0,
};

function getErrorMessage(error: unknown): string {
  console.error('[Nalra Store]', error);
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Terjadi kesalahan saat mengakses database lokal.';
}

export const useFinanceStore = create<FinanceState>()((set, get) => ({
  isInitialized: false,
  isLoading: false,
  error: null,
  resetVersion: 0,
  selectedMonth: toMonthStr(),
  accountGroups: [],
  accounts: [],
  archivedAccounts: [],
  categories: [],
  useSubCategories: false,
  themeMode: 'system',
  dailyReminder: DEFAULT_DAILY_REMINDER,
  transactions: [],
  monthlySummary: INITIAL_MONTHLY_SUMMARY,
  balanceSummary: INITIAL_BALANCE_SUMMARY,

  initialize: async () => {
    if (get().isInitialized || get().isLoading) {
      return;
    }
    await get().refreshAll();
  },

  setSelectedMonth: async (monthStr: string) => {
    set({ selectedMonth: monthStr });
    await get().loadTransactionsForMonth(monthStr);
  },

  stepSelectedMonth: async (deltaMonths: number) => {
    const nextMonth = shiftMonth(get().selectedMonth, deltaMonths);
    await get().setSelectedMonth(nextMonth);
  },

  loadAccounts: async () => {
    set({ error: null });
    try {
      const accountGroups = await getAccountGroups();
      const allAccounts = await getAccounts(true);
      const activeAccounts = allAccounts.filter((a) => a.is_archived === 0);
      const archivedAccounts = allAccounts.filter((a) => a.is_archived !== 0);

      set({
        accountGroups,
        accounts: activeAccounts,
        archivedAccounts,
        balanceSummary: calculateBalanceSummary(activeAccounts),
      });
    } catch (error) {
      set({
        error: getErrorMessage(error),
      });
    }
  },

  loadCategories: async () => {
    set({ error: null });
    try {
      const categories = await getCategories(undefined, false);
      set({ categories });
    } catch (error) {
      set({
        error: getErrorMessage(error),
      });
    }
  },

  loadTransactionsForMonth: async (monthStr?: string) => {
    const targetMonth = monthStr ?? get().selectedMonth;
    set({ isLoading: true, error: null });
    try {
      const transactions = await getTransactionsByMonth(targetMonth);
      set({
        isLoading: false,
        transactions,
        monthlySummary: calculateMonthlySummary(transactions),
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error),
      });
    }
  },

  addAccountGroup: async (input) => {
    set({ error: null });
    try {
      const id = await createAccountGroup(input);
      await get().loadAccounts();
      return id;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  editAccountGroup: async (id, input) => {
    set({ error: null });
    try {
      await updateAccountGroup(id, input);
      await get().loadAccounts();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  removeAccountGroup: async (id) => {
    set({ error: null });
    try {
      await deleteAccountGroup(id);
      await get().loadAccounts();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  addAccount: async (input) => {
    set({ error: null });
    try {
      const id = await createAccount(input);
      await get().loadAccounts();
      return id;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  editAccount: async (id, input) => {
    set({ error: null });
    try {
      await updateAccount(id, input);
      const allAccounts = await getAccounts(true);
      const activeAccounts = allAccounts.filter((a) => a.is_archived === 0);
      const archivedAccounts = allAccounts.filter((a) => a.is_archived !== 0);
      const trimmedName = input.name.trim();

      set((state) => ({
        accounts: activeAccounts,
        archivedAccounts,
        balanceSummary: calculateBalanceSummary(activeAccounts),
        transactions: state.transactions.map((tx) =>
          tx.account_id === id || tx.to_account_id === id
            ? {
                ...tx,
                account_name: tx.account_id === id ? trimmedName : tx.account_name,
                to_account_name:
                  tx.to_account_id === id ? trimmedName : tx.to_account_name,
              }
            : tx
        ),
      }));
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  archiveAccountById: async (id, isArchived = true) => {
    set({ error: null });
    try {
      await archiveAccount(id, isArchived);
      await get().loadAccounts();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  removeAccountPermanently: async (id) => {
    set({ error: null });
    try {
      await deleteAccountPermanently(id);
      await get().refreshAll();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  addCategory: async (input) => {
    set({ error: null });
    try {
      const id = await createCategory(input);
      await get().loadCategories();
      return id;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  editCategory: async (id, input) => {
    set({ error: null });
    try {
      await updateCategory(id, input);
      await get().refreshAll();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  removeCategory: async (id) => {
    set({ error: null });
    try {
      await deleteCategory(id);
      await get().refreshAll();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  setUseSubCategories: async (enabled) => {
    set({ useSubCategories: enabled, error: null });
    try {
      await setUseSubCategoriesSetting(enabled);
    } catch (error) {
      set({ error: getErrorMessage(error) });
    }
  },

  setThemeMode: async (mode) => {
    set({ themeMode: mode, error: null });
    try {
      await setThemeModeSetting(mode);
    } catch (error) {
      set({ error: getErrorMessage(error) });
    }
  },

  setDailyReminder: async (settings) => {
    set({ dailyReminder: settings, error: null });
    try {
      await setDailyReminderSettings(settings);
      await syncDailyReminder(settings);
    } catch (error) {
      set({ error: getErrorMessage(error) });
    }
  },

  addTransaction: async (input) => {
    set({ error: null });
    try {
      const id = await createTransaction(input);
      await get().refreshAll();
      void syncDailyReminder();
      return id;
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  editTransaction: async (id, input) => {
    set({ error: null });
    try {
      await updateTransaction(id, input);
      await get().refreshAll();
      void syncDailyReminder();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  removeTransaction: async (id) => {
    set({ error: null });
    try {
      await deleteTransaction(id);
      await get().refreshAll();
      void syncDailyReminder();
    } catch (error) {
      set({ error: getErrorMessage(error) });
      throw error;
    }
  },

  resetAllData: async () => {
    set({ isLoading: true, error: null });
    try {
      await resetDatabase(true);
      const todayMonth = toMonthStr();
      set((state) => ({
        resetVersion: state.resetVersion + 1,
        selectedMonth: todayMonth,
      }));
      await get().refreshAll();
      void syncDailyReminder();
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error),
      });
      throw error;
    }
  },

  refreshAll: async () => {
    set({ isLoading: true, error: null });
    try {
      const db = await initDatabase();
      const targetMonth = get().selectedMonth;
      const accountGroups = await getAccountGroups(db);
      const allAccounts = await getAccounts(true, db);
      const activeAccounts = allAccounts.filter((a) => a.is_archived === 0);
      const archivedAccounts = allAccounts.filter((a) => a.is_archived !== 0);
      const categories = await getCategories(undefined, false, db);
      const useSubCategories = await getUseSubCategories(db);
      const themeMode = await getThemeMode(db);
      const dailyReminder = await getDailyReminderSettings(db);
      const transactions = await getTransactionsByMonth(targetMonth, db);

      set({
        isInitialized: true,
        isLoading: false,
        accountGroups,
        accounts: activeAccounts,
        archivedAccounts,
        categories,
        useSubCategories,
        themeMode,
        dailyReminder,
        transactions,
        monthlySummary: calculateMonthlySummary(transactions),
        balanceSummary: calculateBalanceSummary(activeAccounts),
      });
    } catch (error) {
      set({
        isLoading: false,
        error: getErrorMessage(error),
      });
    }
  },

  clearError: () => set({ error: null }),
}));
