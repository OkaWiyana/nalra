import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react-native';
import { BottomSheetModal } from './BottomSheetModal';
import { FormErrorBanner } from './FormErrorBanner';
import type { NalraDialogConfig } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { Category, CategoryType } from '../types/finance';
import {
  CategoryIcon,
  ICON_CATEGORIES,
  searchCategoryIcons,
  type IconCategoryId,
} from './CategoryIcon';
import { NalraInlineDialog } from './NalraDialogModal';

interface CategoryFormModalProps {
  visible: boolean;
  category?: Category | null;
  defaultType?: CategoryType;
  onClose: () => void;
  onSaved?: (categoryId: number) => void;
}

export function CategoryFormModal({
  visible,
  category = null,
  defaultType = 'expense',
  onClose,
  onSaved,
}: CategoryFormModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { width: windowWidth } = useWindowDimensions();
  const iconTileSize = useMemo(() => {
    const innerWidth = Math.max(windowWidth - spacing.xl * 2, 240);
    const cols = 5;
    const gap = spacing.sm;
    return Math.floor((innerWidth - gap * (cols - 1)) / cols);
  }, [windowWidth]);
  const categories = useFinanceStore((s) => s.categories);
  const addCategory = useFinanceStore((s) => s.addCategory);
  const editCategory = useFinanceStore((s) => s.editCategory);
  const removeCategory = useFinanceStore((s) => s.removeCategory);

  const isEditing = Boolean(category);
  const isMainCategory = !category || category.parent_id === null;

  const [catType, setCatType] = useState<CategoryType>(defaultType);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('Tag');
  const [subEnabled, setSubEnabled] = useState(false);
  const [newSubName, setNewSubName] = useState('');
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editingSubName, setEditingSubName] = useState('');
  const [isSubBusy, setIsSubBusy] = useState(false);
  const [isPickingIcon, setIsPickingIcon] = useState(false);
  const [iconSearch, setIconSearch] = useState('');
  const [iconCategory, setIconCategory] = useState<IconCategoryId>('all');
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const nameInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [nameError, setNameError] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [inlineDialog, setInlineDialog] = useState<NalraDialogConfig | null>(
    null
  );

  const isSearchingIcons = iconSearch.trim().length > 0;
  const activeIconCategory: IconCategoryId = isSearchingIcons
    ? 'all'
    : iconCategory;

  const filteredIcons = useMemo(
    () => searchCategoryIcons(iconSearch, iconCategory),
    [iconSearch, iconCategory]
  );

  const childCategories = useMemo(() => {
    if (!category || category.parent_id !== null) {
      return [];
    }
    return categories.filter((c) => c.parent_id === category.id);
  }, [categories, category]);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setErrorMsg(null);
    setNameError(false);
    setIsPickingIcon(false);
    setIconSearch('');
    setIconCategory('all');
    setNewSubName('');
    setEditingSubId(null);
    setEditingSubName('');
    if (category) {
      setCatType(category.type);
      setName(category.name);
      setIcon(category.icon || 'Tag');
      setSubEnabled(category.sub_enabled === 1);
    } else {
      setCatType(defaultType);
      setName('');
      setIcon(defaultType === 'income' ? 'Wallet' : 'Tag');
      setSubEnabled(false);
    }
  }, [visible, category, defaultType]);

  const handleToggleSubEnabled = async (nextValue: boolean) => {
    setSubEnabled(nextValue);
    if (!category || category.parent_id !== null) {
      return;
    }
    setIsSubBusy(true);
    setErrorMsg(null);
    setNameError(false);
    try {
      await editCategory(category.id, {
        name: name.trim() || category.name,
        icon,
        parent_id: category.parent_id,
        sub_enabled: nextValue,
      });
    } catch (error) {
      setSubEnabled(!nextValue);
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Gagal mengubah pengaturan sub-kategori.'
      );
    } finally {
      setIsSubBusy(false);
    }
  };

  const handleAddSubCategory = async () => {
    if (!category || isSubBusy) {
      return;
    }
    const trimmed = newSubName.trim();
    if (!trimmed) {
      return;
    }
    setIsSubBusy(true);
    setErrorMsg(null);
    setNameError(false);
    try {
      await addCategory({
        name: trimmed,
        type: category.type,
        icon,
        parent_id: category.id,
      });
      setNewSubName('');
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal menambah sub-kategori.'
      );
    } finally {
      setIsSubBusy(false);
    }
  };

  const handleSaveSubCategoryEdit = async (sub: Category) => {
    const trimmed = editingSubName.trim();
    if (!trimmed || isSubBusy) {
      return;
    }
    setIsSubBusy(true);
    setErrorMsg(null);
    setNameError(false);
    try {
      await editCategory(sub.id, {
        name: trimmed,
        icon: sub.icon || icon,
        parent_id: sub.parent_id,
      });
      setEditingSubId(null);
      setEditingSubName('');
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal mengubah sub-kategori.'
      );
    } finally {
      setIsSubBusy(false);
    }
  };

  const handleDeleteSubCategory = (sub: Category) => {
    setInlineDialog({
      title: 'Hapus Sub-kategori?',
      message: `Sub-kategori "${sub.name}" akan dihapus dari daftar pilihan.`,
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSubBusy(true);
              try {
                await removeCategory(sub.id);
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus sub-kategori.'
                );
              } finally {
                setIsSubBusy(false);
              }
            })();
          },
        },
      ],
    });
  };

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(true);
      setErrorMsg('Nama kategori wajib diisi.');
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      nameInputRef.current?.focus();
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setNameError(false);
    try {
      if (category) {
        await editCategory(category.id, {
          name: trimmed,
          icon,
          parent_id: category.parent_id,
          sub_enabled: isMainCategory ? subEnabled : false,
        });
        onSaved?.(category.id);
      } else {
        const createdId = await addCategory({
          name: trimmed,
          type: catType,
          icon,
          parent_id: null,
          sub_enabled: subEnabled,
        });
        onSaved?.(createdId);
      }
      onClose();
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal menyimpan kategori.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (!category) {
      return;
    }
    setInlineDialog({
      title: 'Hapus Kategori?',
      message: `Kategori "${category.name}" akan dihapus dari daftar pilihan. Catatan transaksi lama yang memakai kategori ini tetap tersimpan aman.`,
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSaving(true);
              try {
                await removeCategory(category.id);
                onClose();
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus kategori.'
                );
                setIsSaving(false);
              }
            })();
          },
        },
      ],
    });
  };

  return (
    <BottomSheetModal
      visible={visible}
      onClose={onClose}
      maxHeight="90%"
      keyboardAvoiding
      overlayContent={
        <NalraInlineDialog
          config={inlineDialog}
          onDismiss={() => setInlineDialog(null)}
        />
      }
    >
          <View style={styles.header}>
            <View style={styles.headerTitleLeft}>
              {isPickingIcon ? (
                <Pressable
                  onPress={() => setIsPickingIcon(false)}
                  hitSlop={10}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Kembali ke form kategori"
                >
                  <ArrowLeft
                    size={20}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              ) : null}
              <Text style={styles.title}>
                {isPickingIcon
                  ? 'Pilih Ikon Kategori'
                  : isEditing
                    ? 'Edit Kategori'
                    : 'Tambah Kategori'}
              </Text>
            </View>
            <View style={styles.headerActions}>
              {isEditing && !isPickingIcon ? (
                <Pressable
                  onPress={handleDelete}
                  hitSlop={10}
                  style={styles.iconBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus kategori"
                >
                  <Trash2
                    size={19}
                    color={theme.semantic.expense}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              ) : null}
              <Pressable onPress={onClose} hitSlop={10} style={styles.iconBtn}>
                <X
                  size={20}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            </View>
          </View>

          {isPickingIcon ? (
            <View style={styles.iconPickerContainer}>
              <View style={styles.iconSearchBar}>
                <Search
                  size={16}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
                <TextInput
                  value={iconSearch}
                  onChangeText={setIconSearch}
                  placeholder="Cari ikon (mis. skincare, motor, kopi, pura)..."
                  placeholderTextColor={theme.text.secondary}
                  style={styles.iconSearchInput}
                />
                {iconSearch.length > 0 ? (
                  <Pressable onPress={() => setIconSearch('')} hitSlop={8}>
                    <X
                      size={16}
                      color={theme.text.secondary}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  </Pressable>
                ) : null}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.iconCategoryTabsContent}
                style={styles.iconCategoryTabs}
              >
                {ICON_CATEGORIES.map((group) => {
                  const active = activeIconCategory === group.id;
                  return (
                    <Pressable
                      key={group.id}
                      onPress={() => {
                        setIconCategory(group.id);
                        if (iconSearch.length > 0) {
                          setIconSearch('');
                        }
                      }}
                      style={[
                        styles.iconCategoryChip,
                        active && styles.iconCategoryChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.iconCategoryChipText,
                          active && styles.iconCategoryChipTextActive,
                        ]}
                      >
                        {group.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <ScrollView
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.iconPickerScroll}
              >
                {filteredIcons.length === 0 ? (
                  <View style={styles.emptyIconSearchBox}>
                    <View style={styles.emptyIconSearchBadge}>
                      <Search
                        size={20}
                        color={theme.text.secondary}
                        strokeWidth={layout.iconStrokeWidth}
                      />
                    </View>
                    <Text style={styles.emptyIconSearchTitle}>
                      Ikon tidak ditemukan
                    </Text>
                    <Text style={styles.emptyIconSearchText}>
                      Belum ada ikon yang cocok dengan &quot;{iconSearch.trim()}&quot;.
                    </Text>
                    <Pressable
                      onPress={() => {
                        setIconSearch('');
                        setIconCategory('all');
                      }}
                      style={styles.emptyIconResetButton}
                    >
                      <Text style={styles.emptyIconResetText}>
                        Reset Pencarian
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.iconGrid}>
                    {filteredIcons.map((iconName) => {
                      const selected = icon === iconName;
                      return (
                        <Pressable
                          key={iconName}
                          onPress={() => {
                            setIcon(iconName);
                            setIsPickingIcon(false);
                            setIconSearch('');
                          }}
                          style={[
                            styles.iconTile,
                            { width: iconTileSize, height: iconTileSize },
                            selected && styles.iconTileSelected,
                          ]}
                        >
                          <CategoryIcon
                            name={iconName}
                            size={21}
                            color={
                              selected
                                ? theme.text.onPrimary
                                : theme.brand.tint
                            }
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </ScrollView>
            </View>
          ) : (
            <>
            <ScrollView
              ref={scrollViewRef}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
            {isEditing ? (
              <View style={styles.typeBadgeRow}>
                <View
                  style={[
                    styles.typeBadge,
                    catType === 'income'
                      ? styles.typeBadgeIncome
                      : styles.typeBadgeExpense,
                  ]}
                >
                  <Text
                    style={[
                      styles.typeBadgeText,
                      catType === 'income'
                        ? styles.typeBadgeTextIncome
                        : styles.typeBadgeTextExpense,
                    ]}
                  >
                    Kategori {catType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                  </Text>
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.label}>Jenis Kategori</Text>
                <View style={styles.typeRow}>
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
                          styles.typeChip,
                          active && styles.typeChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            active && styles.typeChipTextActive,
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}

            <Text style={styles.label}>Nama Kategori</Text>
            <TextInput
              ref={nameInputRef}
              value={name}
              onChangeText={(text) => {
                setName(text);
                if (nameError) {
                  setNameError(false);
                  setErrorMsg(null);
                }
              }}
              placeholder="Contoh: Kopi, Langganan, Freelance"
              placeholderTextColor={theme.text.secondary}
              style={[styles.input, nameError && styles.inputError]}
              autoFocus={!isEditing}
            />

            <Text style={styles.label}>Ikon Kategori</Text>
            <Pressable
              onPress={() => setIsPickingIcon(true)}
              style={({ pressed }) => [
                styles.iconSelectorCard,
                pressed && styles.iconSelectorCardPressed,
              ]}
            >
              <View style={styles.iconSelectorBadge}>
                <CategoryIcon
                  name={icon}
                  size={20}
                  color={theme.brand.tint}
                />
              </View>
              <View style={styles.iconSelectorTextBlock}>
                <Text style={styles.iconSelectorTitle}>Ikon Terpilih</Text>
                <Text style={styles.iconSelectorSubtitle}>
                  Ketuk untuk memilih ikon lain
                </Text>
              </View>
              <ChevronDown
                size={18}
                color={theme.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>

            {isMainCategory ? (
              <View style={styles.subToggleCard}>
                <View style={styles.subToggleTextBlock}>
                  <Text style={styles.subToggleTitle}>
                    Aktifkan Sub-kategori
                  </Text>
                  <Text style={styles.subToggleSubtitle}>
                    {subEnabled
                      ? 'Aktif, kategori ini memiliki rincian sub-kategori sendiri.'
                      : 'Nonaktif, tampil ringkas sebagai kategori tunggal.'}
                  </Text>
                </View>
                <Switch
                  value={subEnabled}
                  disabled={isSubBusy}
                  onValueChange={(val) => void handleToggleSubEnabled(val)}
                  trackColor={{
                    false: theme.border.default,
                    true: theme.brand.primary,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ) : null}

            {isEditing && category?.parent_id === null && subEnabled ? (
              <View style={styles.subSection}>
                <Text style={styles.label}>
                  Sub-kategori ({childCategories.length})
                </Text>

                {childCategories.map((sub) => {
                  const isEditingThis = editingSubId === sub.id;
                  return (
                    <View key={sub.id} style={styles.subRow}>
                      {isEditingThis ? (
                        <>
                          <TextInput
                            value={editingSubName}
                            onChangeText={setEditingSubName}
                            style={styles.subEditInput}
                            autoFocus
                          />
                          <Pressable
                            onPress={() => void handleSaveSubCategoryEdit(sub)}
                            disabled={isSubBusy}
                            style={styles.subActionBtn}
                          >
                            <Check
                              size={16}
                              color={theme.semantic.income}
                              strokeWidth={2.2}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              setEditingSubId(null);
                              setEditingSubName('');
                            }}
                            style={styles.subActionBtn}
                          >
                            <X
                              size={16}
                              color={theme.text.secondary}
                              strokeWidth={2}
                            />
                          </Pressable>
                        </>
                      ) : (
                        <>
                          <Text style={styles.subName} numberOfLines={1}>
                            {sub.name}
                          </Text>
                          <Pressable
                            onPress={() => {
                              setEditingSubId(sub.id);
                              setEditingSubName(sub.name);
                            }}
                            style={styles.subActionBtn}
                          >
                            <Pencil
                              size={15}
                              color={theme.text.secondary}
                              strokeWidth={layout.iconStrokeWidth}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeleteSubCategory(sub)}
                            style={styles.subActionBtn}
                          >
                            <Trash2
                              size={15}
                              color={theme.semantic.expense}
                              strokeWidth={layout.iconStrokeWidth}
                            />
                          </Pressable>
                        </>
                      )}
                    </View>
                  );
                })}

                <View style={styles.subAddRow}>
                  <TextInput
                    value={newSubName}
                    onChangeText={setNewSubName}
                    placeholder="Tambah sub-kategori baru..."
                    placeholderTextColor={theme.text.secondary}
                    style={styles.subAddInput}
                  />
                  <Pressable
                    onPress={() => void handleAddSubCategory()}
                    disabled={isSubBusy || !newSubName.trim()}
                    style={[
                      styles.subAddBtn,
                      (!newSubName.trim() || isSubBusy) && styles.subAddBtnDisabled,
                    ]}
                  >
                    <Plus size={16} color="#FFFFFF" strokeWidth={2.2} />
                  </Pressable>
                </View>
              </View>
            ) : null}

            </ScrollView>

            <View style={styles.sheetFooter}>
              <FormErrorBanner message={errorMsg} />
              <Pressable
                onPress={() => void handleSave()}
                disabled={isSaving}
                style={({ pressed }) => [
                  styles.saveButton,
                  pressed && styles.saveButtonPressed,
                  isSaving && styles.saveButtonDisabled,
                ]}
              >
                {isSaving ? (
                  <ActivityIndicator color={theme.text.onPrimary} />
                ) : (
                  <Text style={styles.saveButtonText}>
                    {isEditing ? 'Simpan Perubahan' : 'Simpan Kategori'}
                  </Text>
                )}
              </Pressable>
            </View>
            </>
          )}
    </BottomSheetModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    headerTitleLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flex: 1,
    },
    iconPickerScroll: {
      flexGrow: 1,
      minHeight: 190,
      paddingBottom: spacing.md,
    },
    iconSelectorCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    iconSelectorCardPressed: {
      opacity: 0.85,
    },
    iconSelectorBadge: {
      width: 38,
      height: 38,
      borderRadius: 10,
      backgroundColor: theme.surface.card,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    iconSelectorTextBlock: {
      flex: 1,
    },
    iconSelectorTitle: {
      ...typography.bodyTitle,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
    },
    iconSelectorSubtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 1,
    },
    iconBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: {
      ...typography.screenTitle,
      color: theme.text.primary,
    },
    typeBadgeRow: {
      flexDirection: 'row',
      marginTop: spacing.xs,
    },
    typeBadge: {
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.pill,
    },
    typeBadgeExpense: {
      backgroundColor: theme.semantic.expenseBg,
    },
    typeBadgeIncome: {
      backgroundColor: theme.semantic.incomeBg,
    },
    typeBadgeText: {
      ...typography.bodyCaption,
      fontWeight: '600',
    },
    typeBadgeTextExpense: {
      color: theme.semantic.expense,
    },
    typeBadgeTextIncome: {
      color: theme.semantic.income,
    },
    label: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
      marginBottom: spacing.xs,
      marginTop: spacing.md,
    },
    typeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    typeChip: {
      flex: 1,
      paddingVertical: spacing.sm,
      borderRadius: radius.input,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
    },
    typeChipActive: {
      backgroundColor: theme.brand.primary,
    },
    typeChipText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    typeChipTextActive: {
      color: theme.text.onPrimary,
    },
    input: {
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    iconPickerContainer: {
      width: '100%',
      flexShrink: 1,
    },
    iconSearchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      marginBottom: spacing.sm,
    },
    iconSearchInput: {
      flex: 1,
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.primary,
      paddingVertical: 4,
    },
    iconCategoryTabs: {
      flexGrow: 0,
      flexShrink: 0,
      marginBottom: spacing.sm,
    },
    iconCategoryTabsContent: {
      gap: spacing.xs + 2,
      paddingVertical: 4,
      alignItems: 'center',
    },
    iconCategoryChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: 8,
      minHeight: 34,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconCategoryChipActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    iconCategoryChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    iconCategoryChipTextActive: {
      color: theme.text.onPrimary,
    },
    emptyIconSearchBox: {
      minHeight: 170,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.lg,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      marginTop: spacing.xs,
    },
    emptyIconSearchBadge: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.surface.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.sm,
    },
    emptyIconSearchTitle: {
      ...typography.bodyTitle,
      fontSize: 15,
      color: theme.text.primary,
      marginBottom: 4,
    },
    emptyIconSearchText: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      textAlign: 'center',
      lineHeight: 18,
    },
    emptyIconResetButton: {
      marginTop: spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 3,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.card,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    emptyIconResetText: {
      ...typography.bodyCaption,
      fontSize: 12,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    subToggleCard: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
      marginTop: spacing.md,
    },
    subToggleTextBlock: {
      flex: 1,
    },
    subToggleTitle: {
      ...typography.bodyTitle,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text.primary,
    },
    subToggleSubtitle: {
      ...typography.bodyCaption,
      fontSize: 11,
      lineHeight: 15,
      color: theme.text.secondary,
      marginTop: 2,
    },
    iconGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    iconTile: {
      borderRadius: 12,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'transparent',
    },
    iconTileSelected: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primaryDark,
    },
    errorText: {
      ...typography.bodyCaption,
      color: theme.semantic.expense,
      marginTop: spacing.sm,
    },
    saveButton: {
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: spacing.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.xs,
    },
    saveButtonPressed: {
      backgroundColor: theme.brand.primaryDark,
    },
    saveButtonDisabled: {
      opacity: 0.65,
    },
    saveButtonText: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.onPrimary,
    },
    subSection: {
      marginTop: spacing.xs,
    },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs + 2,
      marginBottom: spacing.xs,
    },
    subName: {
      flex: 1,
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.primary,
    },
    subEditInput: {
      flex: 1,
      backgroundColor: theme.surface.card,
      borderRadius: radius.input - 2,
      borderWidth: 1,
      borderColor: theme.brand.tint,
      paddingHorizontal: spacing.sm,
      paddingVertical: 4,
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.primary,
    },
    subActionBtn: {
      padding: 4,
    },
    subAddRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    subAddInput: {
      flex: 1,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.primary,
    },
    subAddBtn: {
      width: 40,
      height: 40,
      borderRadius: radius.input,
      backgroundColor: theme.brand.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    subAddBtnDisabled: {
      opacity: 0.45,
    },
    inputError: {
      borderColor: theme.semantic.expense,
      borderWidth: 1.5,
    },
    sheetFooter: {
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
    },
  });
