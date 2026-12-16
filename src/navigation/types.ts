import type {
  CategoryType,
  TransactionType,
  TransactionWithDetails,
} from '../types/finance';

export type MainTabParamList = {
  Transaksi: undefined;
  Statistik: undefined;
  Aset: undefined;
  Pengaturan: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  TransactionForm:
    | {
        transaction?: TransactionWithDetails;
        initialType?: TransactionType;
        initialDateStr?: string;
      }
    | undefined;
  CategoryTransactions: {
    categoryId: number | null;
    categoryName: string;
    categoryIcon: string | null;
    type: CategoryType;
    startDateStr: string;
    endDateStr: string;
    periodLabel: string;
    accountId?: number | null;
    accountName?: string | null;
    searchQuery?: string;
    totalAmount: number;
    percentage: number;
  };
  Categories: undefined;
};
