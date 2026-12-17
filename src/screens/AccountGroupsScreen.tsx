import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowLeft,
  ChevronRight,
  Layers,
  Plus,
} from 'lucide-react-native';
import { AccountGroupFormModal } from '../components/AccountGroupFormModal';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { AccountGroup } from '../types/finance';

export function AccountGroupsScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();

  const accountGroups = useFinanceStore((s) => s.accountGroups);
  const accounts = useFinanceStore((s) => s.accounts);
  const archivedAccounts = useFinanceStore((s) => s.archivedAccounts);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<AccountGroup | null>(null);

  const countByGroupId = useMemo(() => {
    const map = new Map<number, number>();
    for (const acc of [...accounts, ...archivedAccounts]) {
      map.set(acc.group_id, (map.get(acc.group_id) ?? 0) + 1);
    }
    return map;
  }, [accounts, archivedAccounts]);

  const handleOpenAdd = () => {
    setEditingGroup(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (group: AccountGroup) => {
    setEditingGroup(group);
    setIsModalOpen(true);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
          >
            <ArrowLeft
              size={20}
              color={theme.text.onPrimary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
          <Text style={styles.headerTitle}>Kelola Jenis Aset</Text>
          <Pressable onPress={handleOpenAdd} style={styles.addBtn}>
            <Plus size={16} color="#FFFFFF" strokeWidth={2.3} />
            <Text style={styles.addBtnText}>Tambah</Text>
          </Pressable>
        </View>
        <Text style={styles.headerSubtitle}>
          Atur pengelompokan dompet seperti Tunai, Bank, E-Wallet, Tabungan, atau Utang.
        </Text>
      </View>

      <View style={styles.body}>
        <FlatList<AccountGroup>
          data={accountGroups}
          keyExtractor={(item) => String(item.id)}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.listContent,
            accountGroups.length === 0 && styles.emptyListContent,
          ]}
          renderItem={({ item, index }) => {
            const isFirst = index === 0;
            const isLast = index === accountGroups.length - 1;
            const usedCount = countByGroupId.get(item.id) ?? 0;
            const isLiability = item.type === 'liability';

            return (
              <View
                style={[
                  styles.rowWrapper,
                  isFirst && styles.rowFirst,
                  isLast && styles.rowLast,
                ]}
              >
                <Pressable
                  onPress={() => handleOpenEdit(item)}
                  style={({ pressed }) => [
                    styles.groupRow,
                    !isLast && styles.rowBorder,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      isLiability && styles.iconCircleLiability,
                    ]}
                  >
                    <Layers
                      size={18}
                      color={
                        isLiability ? theme.semantic.expense : theme.brand.tint
                      }
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  </View>
                  <View style={styles.textBlock}>
                    <Text style={styles.groupName}>{item.name}</Text>
                    <Text style={styles.groupMeta}>
                      {isLiability ? 'Utang / Liabilitas' : 'Aset / Harta'} •{' '}
                      {usedCount} aset
                    </Text>
                  </View>
                  <ChevronRight
                    size={16}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <Layers
                  size={26}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum ada jenis aset</Text>
              <Text style={styles.emptySubtitle}>
                Tambahkan jenis pengelompokan seperti Tunai, Bank, E-Wallet, atau Pinjaman.
              </Text>
              <Pressable onPress={handleOpenAdd} style={styles.emptyAddBtn}>
                <Text style={styles.emptyAddBtnText}>+ Buat Jenis Aset</Text>
              </Pressable>
            </View>
          }
        />
      </View>

      <AccountGroupFormModal
        visible={isModalOpen}
        group={editingGroup}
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
    header: {
      backgroundColor: theme.surface.header,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.lg,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs + 2,
    },
    backBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.headerButton,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      ...typography.screenTitle,
      color: theme.text.onPrimary,
    },
    headerSubtitle: {
      ...typography.bodyCaption,
      color: 'rgba(248, 245, 238, 0.8)',
      textAlign: 'center',
    },
    addBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.brand.accent,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
    },
    addBtnText: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: '#FFFFFF',
    },
    body: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    listContent: {
      padding: spacing.lg,
      paddingBottom: spacing['2xl'],
    },
    emptyListContent: {
      flexGrow: 1,
      justifyContent: 'center',
    },
    rowWrapper: {
      backgroundColor: theme.surface.card,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
    },
    rowFirst: {
      borderTopLeftRadius: radius.card,
      borderTopRightRadius: radius.card,
      borderTopWidth: 1,
    },
    rowLast: {
      borderBottomLeftRadius: radius.card,
      borderBottomRightRadius: radius.card,
      borderBottomWidth: 1,
    },
    groupRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
    },
    rowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    rowPressed: {
      backgroundColor: theme.surface.subtle,
    },
    iconCircle: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.brand.softBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.md,
    },
    iconCircleLiability: {
      backgroundColor: theme.semantic.expenseBg,
    },
    textBlock: {
      flex: 1,
      marginRight: spacing.sm,
    },
    groupName: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    groupMeta: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 2,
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
