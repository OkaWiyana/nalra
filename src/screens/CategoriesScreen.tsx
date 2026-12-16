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
import { ArrowLeft, ChevronRight, Plus, Tag } from 'lucide-react-native';
import { CategoryFormModal } from '../components/CategoryFormModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { Category, CategoryType } from '../types/finance';

export function CategoriesScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation();
  const categories = useFinanceStore((s) => s.categories);

  const [catType, setCatType] = useState<CategoryType>('expense');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const subCountByParent = useMemo(() => {
    const map = new Map<number, number>();
    for (const c of categories) {
      if (c.parent_id !== null) {
        map.set(c.parent_id, (map.get(c.parent_id) ?? 0) + 1);
      }
    }
    return map;
  }, [categories]);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === catType && c.parent_id === null),
    [categories, catType]
  );

  const handleOpenAdd = () => {
    setEditingCategory(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (category: Category) => {
    setEditingCategory(category);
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
          <Text style={styles.headerTitle}>Kelola Kategori</Text>
          <Pressable onPress={handleOpenAdd} style={styles.addBtn}>
            <Plus size={16} color="#FFFFFF" strokeWidth={2.3} />
            <Text style={styles.addBtnText}>Tambah</Text>
          </Pressable>
        </View>

        <View style={styles.segmentedControl}>
          {(
            [
              { value: 'expense', label: 'Pengeluaran' },
              { value: 'income', label: 'Pemasukan' },
            ] as const
          ).map((opt) => {
            const active = catType === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setCatType(opt.value)}
                style={[
                  styles.segmentItem,
                  active && styles.segmentItemActive,
                ]}
              >
                <Text
                  style={[
                    styles.segmentText,
                    active && styles.segmentTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.body}>
        <FlatList<Category>
          data={filteredCategories}
          keyExtractor={(item) => String(item.id)}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={[
            styles.listContent,
            filteredCategories.length === 0 && styles.emptyListContent,
          ]}
          renderItem={({ item, index }) => {
            const isFirst = index === 0;
            const isLast = index === filteredCategories.length - 1;
            const subCount = subCountByParent.get(item.id) ?? 0;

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
                    styles.categoryRow,
                    !isLast && styles.rowBorder,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.iconCircle}>
                    <CategoryIcon
                      name={item.icon}
                      size={18}
                      color={theme.brand.tint}
                    />
                  </View>
                  <View style={styles.textBlock}>
                    <Text style={styles.categoryName}>{item.name}</Text>
                    {item.sub_enabled === 1 ? (
                      <Text style={styles.subHint}>
                        Sub-kategori aktif ({subCount})
                      </Text>
                    ) : null}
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
                <Tag
                  size={26}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum ada kategori</Text>
              <Text style={styles.emptySubtitle}>
                Buat kategori {catType === 'income' ? 'pemasukan' : 'pengeluaran'} Anda sendiri dan pilih ikon yang sesuai.
              </Text>
              <Pressable onPress={handleOpenAdd} style={styles.emptyAddBtn}>
                <Text style={styles.emptyAddBtnText}>+ Buat Kategori</Text>
              </Pressable>
            </View>
          }
        />
      </View>

      <CategoryFormModal
        visible={isModalOpen}
        category={editingCategory}
        defaultType={catType}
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
      marginBottom: spacing.md,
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
    segmentedControl: {
      flexDirection: 'row',
      backgroundColor: theme.surface.headerTrack,
      borderRadius: radius.input,
      padding: 4,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    segmentItemActive: {
      backgroundColor: theme.surface.headerPillActive,
    },
    segmentText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: 'rgba(248, 245, 238, 0.78)',
    },
    segmentTextActive: {
      color: theme.surface.headerPillText,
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
    categoryRow: {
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
    textBlock: {
      flex: 1,
      marginRight: spacing.sm,
    },
    categoryName: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    subHint: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.brand.tint,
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
