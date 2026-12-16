import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
  type SectionListData,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Archive,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Plus,
  Wallet,
} from 'lucide-react-native';
import { AccountFormModal } from '../components/AccountFormModal';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { AccountGroup, AccountWithGroup } from '../types/finance';
import { formatIDR, roundCurrency } from '../utils/currency';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface AccountGroupSection {
  group: AccountGroup;
  subtotal: number;
  data: AccountWithGroup[];
}

export function AccountsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();
  const accountGroups = useFinanceStore((s) => s.accountGroups);
  const accounts = useFinanceStore((s) => s.accounts);
  const archivedAccounts = useFinanceStore((s) => s.archivedAccounts);
  const balanceSummary = useFinanceStore((s) => s.balanceSummary);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountWithGroup | null>(
    null
  );
  const [showArchived, setShowArchived] = useState(false);

  const sections: AccountGroupSection[] = useMemo(() => {
    const map = new Map<number, AccountWithGroup[]>();
    for (const acc of accounts) {
      const list = map.get(acc.group_id) ?? [];
      list.push(acc);
      map.set(acc.group_id, list);
    }

    return accountGroups
      .map((group) => {
        const data = map.get(group.id) ?? [];
        const subtotal = roundCurrency(
          data.reduce((sum, item) => sum + item.balance, 0)
        );
        return {
          group,
          subtotal,
          data,
        };
      })
      .filter((entry) => entry.data.length > 0);
  }, [accountGroups, accounts]);

  const handleOpenAdd = () => {
    setEditingAccount(null);
    setIsModalOpen(true);
  };

  const handleOpenDetail = (account: AccountWithGroup) => {
    navigation.navigate('AccountDetail', { accountId: account.id });
  };

  const handleOpenEdit = (account: AccountWithGroup) => {
    setEditingAccount(account);
    setIsModalOpen(true);
  };

  const renderSectionHeader = ({
    section,
  }: {
    section: SectionListData<AccountWithGroup, AccountGroupSection>;
  }) => (
    <View style={styles.groupHeaderRow}>
      <Text style={styles.groupTitle}>{section.group.name}</Text>
      <Text
        style={[
          styles.groupSubtotal,
          section.subtotal < 0 && { color: theme.semantic.expense },
        ]}
      >
        {formatIDR(section.subtotal)}
      </Text>
    </View>
  );

  const renderArchivedFooter = () => {
    if (archivedAccounts.length === 0) {
      return null;
    }

    return (
      <View style={styles.archivedWrapper}>
        <Pressable
          onPress={() => setShowArchived((prev) => !prev)}
          style={styles.archivedToggle}
        >
          <View style={styles.archivedLeft}>
            <Archive
              size={16}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
            <Text style={styles.archivedToggleText}>
              Aset Diarsipkan ({archivedAccounts.length})
            </Text>
          </View>
          {showArchived ? (
            <ChevronUp
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          ) : (
            <ChevronDown
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          )}
        </Pressable>

        {showArchived ? (
          <View style={styles.archivedCard}>
            {archivedAccounts.map((acc, index) => (
              <Pressable
                key={acc.id}
                onPress={() => handleOpenDetail(acc)}
                onLongPress={() => handleOpenEdit(acc)}
                style={({ pressed }) => [
                  styles.accountRow,
                  index < archivedAccounts.length - 1 && styles.accountRowBorder,
                  pressed && styles.accountRowPressed,
                ]}
              >
                <View style={styles.accountInfo}>
                  <Text style={styles.archivedName}>{acc.name}</Text>
                  <Text style={styles.accountNote}>
                    {acc.group_name} • Ketuk untuk lihat laporan • Tahan untuk edit
                  </Text>
                </View>

                <View style={styles.accountRight}>
                  <Text style={styles.archivedBalance}>
                    {formatIDR(acc.balance)}
                  </Text>
                  <ChevronRight
                    size={16}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Aset & Saldo</Text>
          <Pressable
            onPress={handleOpenAdd}
            style={({ pressed }) => [
              styles.addAccountBtn,
              pressed && styles.addAccountBtnPressed,
            ]}
          >
            <Plus size={16} color="#FFFFFF" strokeWidth={2.3} />
            <Text style={styles.addAccountBtnText}>Tambah</Text>
          </Pressable>
        </View>

        <View style={styles.netWorthCard}>
          <Text style={styles.netWorthLabel}>Aset Bersih</Text>
          <Text style={styles.netWorthValue}>
            {formatIDR(balanceSummary.netWorth)}
          </Text>

          <View style={styles.subSummaryRow}>
            <View style={styles.subSummaryCol}>
              <Text style={styles.subSummaryLabel}>Total Aset</Text>
              <Text
                style={[styles.subSummaryVal, { color: theme.semantic.income }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatIDR(balanceSummary.totalAssets)}
              </Text>
            </View>
            <View style={styles.subDivider} />
            <View style={styles.subSummaryCol}>
              <Text style={styles.subSummaryLabel}>Total Utang</Text>
              <Text
                style={[styles.subSummaryVal, { color: theme.semantic.expense }]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatIDR(balanceSummary.totalLiabilities)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <SectionList<AccountWithGroup, AccountGroupSection>
          sections={sections}
          keyExtractor={(item) => String(item.id)}
          stickySectionHeadersEnabled={false}
          initialNumToRender={15}
          maxToRenderPerBatch={15}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.scrollContent,
            sections.length === 0 && archivedAccounts.length === 0 && styles.emptyListContent,
          ]}
          renderSectionHeader={renderSectionHeader}
          ListFooterComponent={renderArchivedFooter}
          renderItem={({ item, index, section }) => {
            const isFirst = index === 0;
            const isLast = index === section.data.length - 1;
            return (
              <View
                style={[
                  styles.groupCardWrapper,
                  isFirst && styles.groupCardFirst,
                  isLast && styles.groupCardLast,
                ]}
              >
                <Pressable
                  onPress={() => handleOpenDetail(item)}
                  onLongPress={() => handleOpenEdit(item)}
                  style={({ pressed }) => [
                    styles.accountRow,
                    !isLast && styles.accountRowBorder,
                    pressed && styles.accountRowPressed,
                  ]}
                >
                  <View style={styles.accountInfo}>
                    <Text style={styles.accountName}>{item.name}</Text>
                    {item.note ? (
                      <Text style={styles.accountNote} numberOfLines={1}>
                        {item.note}
                      </Text>
                    ) : null}
                  </View>

                  <View style={styles.accountRight}>
                    <Text
                      style={[
                        styles.accountBalance,
                        item.balance < 0 && { color: theme.semantic.expense },
                      ]}
                    >
                      {formatIDR(item.balance)}
                    </Text>
                    <ChevronRight
                      size={16}
                      color={theme.text.secondary}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  </View>
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Wallet
                  size={26}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum ada aset</Text>
              <Text style={styles.emptySubtitle}>
                Tambahkan sumber dana atau penyimpanan uang Anda seperti Tunai, Rekening Bank, E-Wallet, atau Investasi.
              </Text>
              <Pressable onPress={handleOpenAdd} style={styles.emptyAddBtn}>
                <Text style={styles.emptyAddBtnText}>+ Tambah Aset Pertama</Text>
              </Pressable>
            </View>
          }
        />
      </View>

      <AccountFormModal
        visible={isModalOpen}
        account={editingAccount}
        onClose={() => setIsModalOpen(false)}
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.surface.header,
    },
    topHeader: {
      backgroundColor: theme.surface.header,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.lg,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    headerTitle: {
      ...typography.screenTitle,
      color: theme.text.onPrimary,
    },
    addAccountBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.brand.accent,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
    },
    addAccountBtnPressed: {
      opacity: 0.9,
    },
    addAccountBtnText: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    netWorthCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    netWorthLabel: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
    },
    netWorthValue: {
      ...typography.displayAmount,
      color: theme.text.primary,
      marginTop: 2,
      marginBottom: spacing.md,
    },
    subSummaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
    },
    subSummaryCol: {
      flex: 1,
    },
    subDivider: {
      width: 1,
      height: 28,
      backgroundColor: theme.border.default,
      marginHorizontal: spacing.md,
    },
    subSummaryLabel: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
    },
    subSummaryVal: {
      ...typography.amountRow,
      marginTop: 2,
    },
    body: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    scrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing['2xl'],
    },
    emptyListContent: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    groupHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.sm,
      marginBottom: spacing.xs + 2,
      paddingHorizontal: 2,
    },
    groupTitle: {
      ...typography.sectionHeader,
      color: theme.text.secondary,
    },
    groupSubtotal: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    groupCardWrapper: {
      backgroundColor: theme.surface.card,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
    },
    groupCardFirst: {
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      borderTopWidth: 1,
    },
    groupCardLast: {
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      borderBottomWidth: 1,
      marginBottom: spacing.md,
    },
    accountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    accountRowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    accountRowPressed: {
      backgroundColor: theme.surface.subtle,
    },
    accountInfo: {
      flex: 1,
      marginRight: spacing.md,
    },
    accountName: {
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    accountNote: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 2,
    },
    accountRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    accountBalance: {
      ...typography.amountRow,
      color: theme.text.primary,
    },
    archivedWrapper: {
      marginTop: spacing.md,
    },
    archivedToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    archivedLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    archivedToggleText: {
      ...typography.sectionHeader,
      color: theme.text.secondary,
      fontVariant: ['tabular-nums'],
    },
    archivedCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
      marginTop: spacing.xs,
    },
    archivedName: {
      ...typography.bodyTitle,
      color: theme.text.secondary,
    },
    archivedBalance: {
      ...typography.amountRow,
      color: theme.text.secondary,
    },
    emptyCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
      alignItems: 'center',
    },
    emptyIcon: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
      marginBottom: spacing.xs,
    },
    emptySubtitle: {
      ...typography.bodyCaption,
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    emptyAddBtn: {
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
    },
    emptyAddBtnText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.onPrimary,
    },
  });
