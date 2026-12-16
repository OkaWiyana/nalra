import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { colors, layout, radius, spacing, typography } from '../theme/tokens';
import type {
  AccountWithGroup,
  Category,
  TransactionType,
} from '../types/finance';

export interface TransactionFilterState {
  type: TransactionType | 'all';
  accountId: number | null;
  categoryId: number | null;
}

export const DEFAULT_TRANSACTION_FILTER: TransactionFilterState = {
  type: 'all',
  accountId: null,
  categoryId: null,
};

interface TransactionFilterModalProps {
  visible: boolean;
  value: TransactionFilterState;
  accounts: readonly AccountWithGroup[];
  categories: readonly Category[];
  onApply: (next: TransactionFilterState) => void;
  onClose: () => void;
}

const TYPE_OPTIONS: ReadonlyArray<{
  value: TransactionType | 'all';
  label: string;
}> = [
  { value: 'all', label: 'Semua' },
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Pindah Saldo' },
];

export function TransactionFilterModal({
  visible,
  value,
  accounts,
  categories,
  onApply,
  onClose,
}: TransactionFilterModalProps) {
  const [draft, setDraft] = useState<TransactionFilterState>(value);

  useEffect(() => {
    if (visible) {
      setDraft(value);
    }
  }, [visible, value]);

  const visibleCategories = useMemo(() => {
    const mainCategories = categories.filter((c) => c.parent_id === null);
    if (draft.type === 'transfer') {
      return [];
    }
    if (draft.type === 'all') {
      return mainCategories;
    }
    return mainCategories.filter((c) => c.type === draft.type);
  }, [categories, draft.type]);

  const handleSelectType = (nextType: TransactionType | 'all') => {
    setDraft((prev) => {
      let nextCatId = prev.categoryId;
      if (nextType === 'transfer') {
        nextCatId = null;
      } else if (nextType !== 'all' && nextCatId !== null) {
        const selected = categories.find((c) => c.id === nextCatId);
        if (selected && selected.type !== nextType) {
          nextCatId = null;
        }
      }
      return { ...prev, type: nextType, categoryId: nextCatId };
    });
  };

  const handleReset = () => {
    onApply(DEFAULT_TRANSACTION_FILTER);
    onClose();
  };

  const handleApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Filter Catatan</Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
              <X
                size={20}
                color={colors.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.sectionLabel}>Jenis Transaksi</Text>
            <View style={styles.wrapRow}>
              {TYPE_OPTIONS.map((opt) => {
                const active = draft.type === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => handleSelectType(opt.value)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionLabel}>Sumber Dana (Aset)</Text>
            <View style={styles.wrapRow}>
              <Pressable
                onPress={() =>
                  setDraft((prev) => ({ ...prev, accountId: null }))
                }
                style={[
                  styles.chip,
                  draft.accountId === null && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    draft.accountId === null && styles.chipTextActive,
                  ]}
                >
                  Semua Aset
                </Text>
              </Pressable>

              {accounts.map((acc) => {
                const active = draft.accountId === acc.id;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() =>
                      setDraft((prev) => ({ ...prev, accountId: acc.id }))
                    }
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {acc.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {draft.type !== 'transfer' && visibleCategories.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>Kategori</Text>
                <View style={styles.wrapRow}>
                  <Pressable
                    onPress={() =>
                      setDraft((prev) => ({ ...prev, categoryId: null }))
                    }
                    style={[
                      styles.chip,
                      draft.categoryId === null && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        draft.categoryId === null && styles.chipTextActive,
                      ]}
                    >
                      Semua Kategori
                    </Text>
                  </Pressable>

                  {visibleCategories.map((cat) => {
                    const active = draft.categoryId === cat.id;
                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() =>
                          setDraft((prev) => ({ ...prev, categoryId: cat.id }))
                        }
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {cat.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
          </ScrollView>

          <View style={styles.footerRow}>
            <Pressable
              onPress={handleReset}
              style={({ pressed }) => [
                styles.resetBtn,
                pressed && styles.resetBtnPressed,
              ]}
            >
              <Text style={styles.resetBtnText}>Reset Filter</Text>
            </Pressable>

            <Pressable
              onPress={handleApply}
              style={({ pressed }) => [
                styles.applyBtn,
                pressed && styles.applyBtnPressed,
              ]}
            >
              <Text style={styles.applyBtnText}>Terapkan</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 28, 25, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    maxHeight: '85%',
    backgroundColor: colors.surface.card,
    borderTopLeftRadius: radius.card + 4,
    borderTopRightRadius: radius.card + 4,
    padding: spacing.xl,
    borderTopWidth: 1,
    borderColor: colors.border.default,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text.primary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.text.secondary,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.pill,
    backgroundColor: colors.surface.subtle,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  chipActive: {
    backgroundColor: colors.brand.primary,
    borderColor: colors.brand.primary,
  },
  chipText: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.text.primary,
  },
  chipTextActive: {
    color: colors.text.onPrimary,
  },
  footerRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  resetBtn: {
    flex: 1,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.surface.background,
    alignItems: 'center',
  },
  resetBtnPressed: {
    backgroundColor: colors.surface.subtle,
  },
  resetBtnText: {
    ...typography.bodyTitle,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  applyBtn: {
    flex: 1.5,
    paddingVertical: spacing.md + 2,
    borderRadius: radius.button,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
  },
  applyBtnPressed: {
    backgroundColor: colors.brand.primaryDark,
  },
  applyBtnText: {
    ...typography.bodyTitle,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text.onPrimary,
  },
});
