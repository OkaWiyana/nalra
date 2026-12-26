import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Calculator,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react-native';
import { AccountFormModal } from '../components/AccountFormModal';
import { BottomSheetModal } from '../components/BottomSheetModal';
import { CalculatorSheetModal } from '../components/CalculatorSheetModal';
import { CategoryFormModal } from '../components/CategoryFormModal';
import { CategoryIcon } from '../components/CategoryIcon';
import { DatePickerModal } from '../components/DatePickerModal';
import { FormErrorBanner } from '../components/FormErrorBanner';
import {
  getTransactionTextSuggestions,
  type TransactionTextSuggestions,
} from '../database/queries';
import { useKeyboardOffset } from '../hooks/useKeyboardOffset';
import type { RootStackParamList } from '../navigation/types';
import { showNalraDialog } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { MindfulTag, TransactionType } from '../types/finance';
import {
  formatIDR,
  formatIntegerCurrencyInput,
  parseSplitCurrencyInput,
  splitCurrencyAmount,
} from '../utils/currency';
import {
  combineDateStrAndTime,
  formatFullDate,
  toDateStr,
} from '../utils/date';
import {
  parseReceiptUris,
  resolveReceiptUri,
  saveReceiptImage,
  serializeReceiptUris,
} from '../utils/receipt';

type FormRouteProp = RouteProp<RootStackParamList, 'TransactionForm'>;
type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const TYPE_OPTIONS: ReadonlyArray<{ value: TransactionType; label: string }> = [
  { value: 'expense', label: 'Pengeluaran' },
  { value: 'income', label: 'Pemasukan' },
  { value: 'transfer', label: 'Pindah Saldo' },
];

export function TransactionFormScreen() {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<FormRouteProp>();

  const editingTx = route.params?.transaction;
  const isEditing = Boolean(editingTx);

  const accountGroups = useFinanceStore((s) => s.accountGroups);
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const editTransaction = useFinanceStore((s) => s.editTransaction);
  const removeTransaction = useFinanceStore((s) => s.removeTransaction);

  const [txType, setTxType] = useState<TransactionType>(
    editingTx?.type ?? route.params?.initialType ?? 'expense'
  );
  const [amountText, setAmountText] = useState<string>(() =>
    editingTx ? splitCurrencyAmount(editingTx.amount).intText : ''
  );
  const [centText, setCentText] = useState<string>(() =>
    editingTx ? splitCurrencyAmount(editingTx.amount).centText : '00'
  );
  const [isCalcOpen, setIsCalcOpen] = useState(false);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const intInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const centInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const fieldYRef = useRef({
    amount: 0,
    account: 0,
    toAccount: 0,
    category: 0,
  });
  const [errorField, setErrorField] = useState<
    'amount' | 'account' | 'toAccount' | 'category' | null
  >(null);
  const { keyboardOffset, containerRef, onContainerLayout } = useKeyboardOffset(true);
  const [dateStr, setDateStr] = useState<string>(
    editingTx?.date_str ?? route.params?.initialDateStr ?? toDateStr(new Date())
  );
  const [accountId, setAccountId] = useState<number>(
    editingTx?.account_id ??
      route.params?.initialAccountId ??
      accounts[0]?.id ??
      0
  );
  const [toAccountId, setToAccountId] = useState<number>(
    editingTx?.to_account_id ?? accounts[1]?.id ?? 0
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    editingTx ? editingTx.category_id : null
  );
  const [title, setTitle] = useState<string>(editingTx?.title ?? '');
  const [note, setNote] = useState<string>(editingTx?.note ?? '');
  const [mindfulTag, setMindfulTag] = useState<MindfulTag | null>(
    editingTx?.mindful_tag ?? null
  );
  const [receiptUris, setReceiptUris] = useState<string[]>(() =>
    parseReceiptUris(editingTx?.receipt_uri)
  );

  const [isDateModalOpen, setIsDateModalOpen] = useState(false);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [assetPickerTarget, setAssetPickerTarget] = useState<
    'source' | 'dest' | null
  >(null);
  const [isCategoryPickerOpen, setIsCategoryPickerOpen] = useState(false);
  const [pickerParentId, setPickerParentId] = useState<number | null>(null);
  const [previewReceiptIndex, setPreviewReceiptIndex] = useState<number | null>(
    null
  );
  const [isPickingImage, setIsPickingImage] = useState(false);
  const [accountModalTarget, setAccountModalTarget] = useState<'source' | 'dest'>('source');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [textSuggestions, setTextSuggestions] =
    useState<TransactionTextSuggestions>({ titles: [], notes: [] });
  const [focusedTextField, setFocusedTextField] = useState<
    'title' | 'note' | null
  >(null);

  useEffect(() => {
    let active = true;
    void getTransactionTextSuggestions()
      .then((res) => {
        if (active) {
          setTextSuggestions(res);
        }
      })
      .catch(() => {
        // Abaikan jika gagal memuat saran teks
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredTitleSuggestions = useMemo(() => {
    const q = title.trim().toLowerCase();
    if (!q && focusedTextField !== 'title') {
      return [];
    }
    return textSuggestions.titles
      .filter((item) => {
        const lower = item.toLowerCase();
        if (!q) return true;
        return lower.includes(q) && lower !== q;
      })
      .slice(0, 6);
  }, [textSuggestions.titles, title, focusedTextField]);

  const filteredNoteSuggestions = useMemo(() => {
    const q = note.trim().toLowerCase();
    if (!q && focusedTextField !== 'note') {
      return [];
    }
    return textSuggestions.notes
      .filter((item) => {
        const lower = item.toLowerCase();
        if (!q) return true;
        return lower.includes(q) && lower !== q;
      })
      .slice(0, 6);
  }, [textSuggestions.notes, note, focusedTextField]);

  const categoryById = useMemo(() => {
    const map = new Map<number, (typeof categories)[number]>();
    for (const c of categories) {
      map.set(c.id, c);
    }
    return map;
  }, [categories]);

  // Sync default account selection only for new transactions
  useEffect(() => {
    if (accounts.length > 0 && accountId === 0) {
      setAccountId(accounts[0].id);
    }
    if (txType === 'transfer' && accounts.length > 1 && toAccountId === 0) {
      const candidate = accounts.find((a) => a.id !== (accountId || accounts[0].id));
      if (candidate) {
        setToAccountId(candidate.id);
      }
    }
  }, [accounts, accountId, toAccountId, txType]);

  const activeCategoryType = txType === 'income' ? 'income' : 'expense';

  const mainCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.type === activeCategoryType && c.parent_id === null
      ),
    [categories, activeCategoryType]
  );

  const subCategoriesByParent = useMemo(() => {
    const map = new Map<number, (typeof categories)[number][]>();
    for (const c of categories) {
      if (c.type === activeCategoryType && c.parent_id !== null) {
        const list = map.get(c.parent_id) ?? [];
        list.push(c);
        map.set(c.parent_id, list);
      }
    }
    return map;
  }, [categories, activeCategoryType]);

  const selectedCategory = useMemo(
    () =>
      selectedCategoryId !== null
        ? (categoryById.get(selectedCategoryId) ?? null)
        : null,
    [categoryById, selectedCategoryId]
  );

  const selectedCategoryDisplay = useMemo(() => {
    if (!selectedCategory) {
      return isEditing ? 'Tanpa Kategori' : 'Pilih kategori';
    }
    if (selectedCategory.parent_id !== null) {
      const parent = categoryById.get(selectedCategory.parent_id);
      if (parent) {
        return parent.sub_enabled === 1
          ? `${parent.name} › ${selectedCategory.name}`
          : parent.name;
      }
    }
    return selectedCategory.name;
  }, [selectedCategory, categoryById, isEditing]);

  const selectedSourceAccount = useMemo(
    () => accounts.find((a) => a.id === accountId) ?? null,
    [accounts, accountId]
  );

  const selectedDestAccount = useMemo(
    () => accounts.find((a) => a.id === toAccountId) ?? null,
    [accounts, toAccountId]
  );

  const groupedAccounts = useMemo(() => {
    const byGroup = new Map<number, (typeof accounts)[number][]>();
    for (const acc of accounts) {
      const list = byGroup.get(acc.group_id) ?? [];
      list.push(acc);
      byGroup.set(acc.group_id, list);
    }
    return accountGroups
      .map((g) => ({ group: g, items: byGroup.get(g.id) ?? [] }))
      .filter((entry) => entry.items.length > 0);
  }, [accountGroups, accounts]);

  const pickerParentCategory =
    pickerParentId !== null ? (categoryById.get(pickerParentId) ?? null) : null;
  const pickerSubCategories =
    pickerParentId !== null ? (subCategoriesByParent.get(pickerParentId) ?? []) : [];

  const clearValidationError = () => {
    if (errorMsg) setErrorMsg(null);
    if (errorField) setErrorField(null);
  };

  const handleTypeChange = (nextType: TransactionType) => {
    setTxType(nextType);
    setErrorMsg(null);
    setErrorField(null);

    if (nextType === 'transfer') {
      if (toAccountId === 0 && accounts.length > 1) {
        const candidate = accounts.find((a) => a.id !== accountId);
        if (candidate) {
          setToAccountId(candidate.id);
        }
      }
      return;
    }

    const nextCatType = nextType === 'income' ? 'income' : 'expense';
    const currentCat =
      selectedCategoryId !== null ? categoryById.get(selectedCategoryId) : null;
    if (!currentCat || currentCat.type !== nextCatType) {
      setSelectedCategoryId(null);
    }
  };

  const handleAmountChange = (raw: string) => {
    clearValidationError();
    if (raw.includes(',')) {
      const [intPart] = raw.split(',');
      setAmountText(formatIntegerCurrencyInput(intPart ?? ''));
      centInputRef.current?.focus();
      return;
    }
    setAmountText(formatIntegerCurrencyInput(raw));
  };

  const handleCentChange = (raw: string) => {
    setCentText(raw.replace(/[^0-9]/g, '').slice(0, 2));
  };

  const handleCentBlur = () => {
    setCentText((prev) => {
      const digits = prev.replace(/[^0-9]/g, '');
      if (!digits) return '00';
      return digits.padEnd(2, '0').slice(0, 2);
    });
  };

  const handleOpenQuickAccount = (target: 'source' | 'dest') => {
    setAccountModalTarget(target);
    setIsAccountModalOpen(true);
  };

  const handleAccountCreated = (newId: number) => {
    if (accountModalTarget === 'dest') {
      setToAccountId(newId);
    } else {
      setAccountId(newId);
    }
  };

  const handlePickFromGallery = async () => {
    if (isPickingImage) {
      return;
    }
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showNalraDialog({
          title: 'Izin Galeri Diperlukan',
          message:
            'Izinkan akses galeri agar Anda dapat melampirkan foto bukti nota.',
          tone: 'warning',
        });
        return;
      }

      setIsPickingImage(true);
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets.length > 0) {
        const addedPaths: string[] = [];
        for (const asset of result.assets) {
          const savedPath = await saveReceiptImage(asset.uri, asset.base64);
          addedPaths.push(savedPath);
        }
        setReceiptUris((prev) => [...prev, ...addedPaths]);
      }
    } catch (error) {
      showNalraDialog({
        title: 'Gagal Memilih Gambar',
        message:
          error instanceof Error
            ? error.message
            : 'Tidak dapat memuat gambar dari galeri.',
        tone: 'danger',
      });
    } finally {
      setIsPickingImage(false);
    }
  };

  const handleTakePhoto = async () => {
    if (isPickingImage) {
      return;
    }
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        showNalraDialog({
          title: 'Izin Kamera Diperlukan',
          message:
            'Izinkan akses kamera agar Anda dapat memotret struk atau bukti transaksi.',
          tone: 'warning',
        });
        return;
      }

      setIsPickingImage(true);
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true,
      });

      if (!result.canceled && result.assets.length > 0) {
        const asset = result.assets[0];
        const savedPath = await saveReceiptImage(asset.uri, asset.base64);
        setReceiptUris((prev) => [...prev, savedPath]);
      }
    } catch (error) {
      showNalraDialog({
        title: 'Gagal Mengambil Foto',
        message:
          error instanceof Error
            ? error.message
            : 'Kamera tidak dapat digunakan.',
        tone: 'danger',
      });
    } finally {
      setIsPickingImage(false);
    }
  };

  const scrollToField = (field: 'amount' | 'account' | 'toAccount' | 'category') => {
    const targetY = Math.max(0, fieldYRef.current[field] - 16);
    scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
  };

  const handleSave = async () => {
    const numericAmount = parseSplitCurrencyInput(amountText, centText);
    if (numericAmount <= 0) {
      setErrorField('amount');
      setErrorMsg('Masukkan nominal transaksi lebih dari Rp 0.');
      scrollToField('amount');
      setTimeout(() => {
        intInputRef.current?.focus();
      }, 80);
      return;
    }
    if (!accountId) {
      Keyboard.dismiss();
      setErrorField('account');
      setErrorMsg('Pilih atau buat minimal satu aset terlebih dahulu.');
      scrollToField('account');
      return;
    }
    if (
      txType !== 'transfer' &&
      selectedCategoryId === null &&
      !isEditing &&
      mainCategories.length > 0
    ) {
      Keyboard.dismiss();
      setErrorField('category');
      setErrorMsg('Pilih kategori terlebih dahulu.');
      scrollToField('category');
      return;
    }
    if (txType === 'transfer') {
      if (!toAccountId) {
        Keyboard.dismiss();
        setErrorField('toAccount');
        setErrorMsg('Pilih aset tujuan untuk pindah saldo.');
        scrollToField('toAccount');
        return;
      }
      if (toAccountId === accountId) {
        Keyboard.dismiss();
        setErrorField('toAccount');
        setErrorMsg('Aset asal dan aset tujuan harus berbeda.');
        scrollToField('toAccount');
        return;
      }
    }

    setIsSubmitting(true);
    setErrorMsg(null);
    setErrorField(null);
    try {
      const timestamp = combineDateStrAndTime(dateStr, editingTx?.timestamp);
      const payload = {
        type: txType,
        account_id: accountId,
        to_account_id: txType === 'transfer' ? toAccountId : null,
        category_id: txType === 'transfer' ? null : selectedCategoryId,
        amount: numericAmount,
        title: title.trim() || null,
        note: note.trim() || null,
        mindful_tag: txType === 'expense' ? mindfulTag : null,
        receipt_uri: serializeReceiptUris(receiptUris),
        date_str: dateStr,
        timestamp,
      };

      if (editingTx) {
        await editTransaction(editingTx.id, payload);
      } else {
        await addTransaction(payload);
      }
      navigation.goBack();
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal menyimpan transaksi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (!editingTx) {
      return;
    }

    showNalraDialog({
      title: 'Hapus Transaksi?',
      message:
        'Transaksi ini akan dihapus dan saldo aset terkait akan dikembalikan. Lanjutkan?',
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSubmitting(true);
              try {
                await removeTransaction(editingTx.id);
                navigation.goBack();
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus transaksi.'
                );
                setIsSubmitting(false);
              }
            })();
          },
        },
      ],
    });
  };

  const accentColor =
    txType === 'income'
      ? theme.semantic.income
      : txType === 'expense'
        ? theme.semantic.expense
        : theme.semantic.transfer;

  const resolvedReceipts = useMemo(
    () =>
      receiptUris
        .map((stored) => ({
          stored,
          preview: resolveReceiptUri(stored),
        }))
        .filter((item): item is { stored: string; preview: string } =>
          Boolean(item.preview)
        ),
    [receiptUris]
  );

  const activePreviewItem =
    previewReceiptIndex !== null
      ? (resolvedReceipts[previewReceiptIndex] ?? null)
      : null;

  const handleRemoveReceiptAt = (indexToRemove: number) => {
    setReceiptUris((prev) => prev.filter((_, idx) => idx !== indexToRemove));
    setPreviewReceiptIndex((prev) => {
      if (prev === null) return null;
      if (prev === indexToRemove) return null;
      return prev > indexToRemove ? prev - 1 : prev;
    });
  };

  // Jika transaksi edit punya kategori dari tipe berbeda atau tanpa kategori
  const hasMismatchedTypeCategory =
    selectedCategory !== null && selectedCategory.type !== activeCategoryType;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View
        ref={containerRef}
        collapsable={false}
        style={styles.flex}
        onLayout={onContainerLayout}
      >
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.headerIconButton}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Tutup"
        >
          <X
            size={22}
            color={theme.text.primary}
            strokeWidth={layout.iconStrokeWidth}
          />
        </Pressable>

        <Text style={styles.headerTitle}>
          {isEditing ? 'Edit Transaksi' : 'Catat Transaksi'}
        </Text>

        {isEditing ? (
          <Pressable
            onPress={handleDelete}
            style={styles.headerIconButton}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Hapus transaksi"
          >
            <Trash2
              size={20}
              color={theme.semantic.expense}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        ) : (
          <View style={styles.headerIconPlaceholder} />
        )}
      </View>

      <KeyboardAvoidingView
        style={[
          styles.flex,
          Platform.OS === 'android' &&
            keyboardOffset > 0 && { paddingBottom: keyboardOffset },
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollViewRef}
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Segmented Control: Pengeluaran | Pemasukan | Pindah Saldo */}
          <View style={styles.segmentedControl}>
            {TYPE_OPTIONS.map((option) => {
              const active = txType === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => handleTypeChange(option.value)}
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
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Input Nominal Besar */}
          <View
            onLayout={(e) => {
              fieldYRef.current.amount = e.nativeEvent.layout.y;
            }}
            style={[
              styles.amountCard,
              errorField === 'amount' && styles.cardErrorBorder,
            ]}
          >
            <View style={styles.amountHeaderRow}>
              <Text style={styles.fieldLabel}>Nominal (Rupiah)</Text>
              <Pressable
                onPress={() => {
                  Keyboard.dismiss();
                  setIsCalcOpen(true);
                }}
                hitSlop={8}
                style={({ pressed }) => [
                  styles.calcTriggerBtn,
                  pressed && styles.calcTriggerPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Buka kalkulator cepat"
              >
                <Calculator
                  size={15}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
                <Text style={styles.calcTriggerText}>Hitung</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => intInputRef.current?.focus()}
              style={styles.amountInputRow}
            >
              <Text style={[styles.currencyPrefix, { color: accentColor }]}>
                Rp
              </Text>
              <TextInput
                ref={intInputRef}
                value={amountText}
                onChangeText={handleAmountChange}
                placeholder="0"
                placeholderTextColor={
                  theme.isDark ? '#4B5350' : theme.border.default
                }
                keyboardType="decimal-pad"
                style={[styles.amountInput, { color: accentColor }]}
                autoFocus={!isEditing}
              />
              <Text
                style={[
                  styles.amountCentComma,
                  {
                    color: amountText ? accentColor : theme.text.secondary,
                  },
                ]}
              >
                ,
              </Text>
              <TextInput
                ref={centInputRef}
                value={centText}
                onChangeText={handleCentChange}
                onBlur={handleCentBlur}
                placeholder="00"
                placeholderTextColor={
                  theme.isDark ? '#4B5350' : theme.border.default
                }
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={[
                  styles.amountCentInput,
                  {
                    color: amountText ? accentColor : theme.text.secondary,
                  },
                ]}
              />
            </Pressable>
          </View>

          {/* Pemilih Tanggal */}
          <View style={styles.sectionBlock}>
            <Text style={styles.fieldLabel}>Tanggal</Text>
            <Pressable
              onPress={() => setIsDateModalOpen(true)}
              style={({ pressed }) => [
                styles.dateButton,
                pressed && styles.dateButtonPressed,
              ]}
            >
              <Calendar
                size={18}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
              <Text style={styles.dateButtonText}>{formatFullDate(dateStr)}</Text>
            </Pressable>
          </View>

          {/* Pemilih Aset (Selector Card Ringkas -> Bottom Sheet) */}
          <View
            onLayout={(e) => {
              fieldYRef.current.account = e.nativeEvent.layout.y;
            }}
            style={styles.sectionBlock}
          >
            <Text style={styles.fieldLabel}>
              {txType === 'transfer' ? 'Dari Aset' : 'Sumber Dana (Aset)'}
            </Text>

            {accounts.length === 0 ? (
              <Pressable
                onPress={() => handleOpenQuickAccount('source')}
                style={styles.emptyNotice}
              >
                <Text style={styles.emptyNoticeText}>
                  Belum ada aset. Ketuk di sini untuk menambahkan sumber dana pertama Anda.
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => {
                  clearValidationError();
                  setAssetPickerTarget('source');
                }}
                style={({ pressed }) => [
                  styles.selectorCard,
                  errorField === 'account' && styles.cardErrorBorder,
                  pressed && styles.dateButtonPressed,
                ]}
              >
                <View style={styles.selectorIconBadge}>
                  <Wallet
                    size={18}
                    color={theme.brand.tint}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </View>
                <View style={styles.selectorTextBlock}>
                  <Text style={styles.selectorTitle} numberOfLines={1}>
                    {selectedSourceAccount
                      ? selectedSourceAccount.name
                      : 'Pilih sumber dana'}
                  </Text>
                  <Text style={styles.selectorSubtitle} numberOfLines={1}>
                    {selectedSourceAccount
                      ? `${selectedSourceAccount.group_name} • ${formatIDR(selectedSourceAccount.balance)}`
                      : 'Ketuk untuk memilih aset'}
                  </Text>
                </View>
                <ChevronDown
                  size={18}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            )}
          </View>

          {/* Pemilih Aset Tujuan untuk Pindah Saldo */}
          {txType === 'transfer' ? (
            <View
              onLayout={(e) => {
                fieldYRef.current.toAccount = e.nativeEvent.layout.y;
              }}
              style={styles.sectionBlock}
            >
              <Text style={styles.fieldLabel}>Ke Aset Tujuan</Text>

              {accounts.length < 2 ? (
                <Pressable
                  onPress={() => handleOpenQuickAccount('dest')}
                  style={styles.emptyNotice}
                >
                  <Text style={styles.emptyNoticeText}>
                    Tambahkan minimal 2 aset untuk memindahkan saldo antar-aset. Ketuk untuk menambah.
                  </Text>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    clearValidationError();
                    setAssetPickerTarget('dest');
                  }}
                  style={({ pressed }) => [
                    styles.selectorCard,
                    errorField === 'toAccount' && styles.cardErrorBorder,
                    pressed && styles.dateButtonPressed,
                  ]}
                >
                  <View style={styles.selectorIconBadge}>
                    <Wallet
                      size={18}
                      color={theme.semantic.transfer}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  </View>
                  <View style={styles.selectorTextBlock}>
                    <Text style={styles.selectorTitle} numberOfLines={1}>
                      {selectedDestAccount
                        ? selectedDestAccount.name
                        : 'Pilih aset tujuan'}
                    </Text>
                    <Text style={styles.selectorSubtitle} numberOfLines={1}>
                      {selectedDestAccount
                        ? `${selectedDestAccount.group_name} • ${formatIDR(selectedDestAccount.balance)}`
                        : 'Ketuk untuk memilih aset tujuan'}
                    </Text>
                  </View>
                  <ChevronDown
                    size={18}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              )}
            </View>
          ) : null}

          {/* Pemilih Kategori (Selector Card Ringkas -> Bottom Sheet) */}
          {txType !== 'transfer' ? (
            <View
              onLayout={(e) => {
                fieldYRef.current.category = e.nativeEvent.layout.y;
              }}
              style={styles.sectionBlock}
            >
              <Text style={styles.fieldLabel}>
                Kategori {txType === 'income' ? 'Pemasukan' : 'Pengeluaran'}
              </Text>

              <Pressable
                onPress={() => {
                  clearValidationError();
                  setPickerParentId(null);
                  setIsCategoryPickerOpen(true);
                }}
                style={({ pressed }) => [
                  styles.selectorCard,
                  errorField === 'category' && styles.cardErrorBorder,
                  pressed && styles.dateButtonPressed,
                ]}
              >
                <View style={styles.selectorIconBadge}>
                  <CategoryIcon
                    name={selectedCategory?.icon ?? 'Tag'}
                    size={18}
                    color={theme.brand.tint}
                  />
                </View>
                <View style={styles.selectorTextBlock}>
                  <Text
                    style={[
                      styles.selectorTitle,
                      !selectedCategory &&
                        !isEditing &&
                        styles.selectorPlaceholder,
                    ]}
                    numberOfLines={1}
                  >
                    {selectedCategoryDisplay}
                  </Text>
                  <Text style={styles.selectorSubtitle} numberOfLines={1}>
                    {hasMismatchedTypeCategory && selectedCategory
                      ? `Tipe berbeda (${selectedCategory.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}) • Ketuk untuk ubah`
                      : selectedCategory
                        ? 'Ketuk untuk mengubah kategori'
                        : 'Ketuk untuk memilih kategori'}
                  </Text>
                </View>
                <ChevronDown
                  size={18}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            </View>
          ) : null}

          {/* Judul & Catatan */}
          <View style={styles.sectionBlock}>
            <Text style={styles.fieldLabel}>Judul / Keterangan</Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              onFocus={() => setFocusedTextField('title')}
              onBlur={() =>
                setFocusedTextField((prev) => (prev === 'title' ? null : prev))
              }
              placeholder={
                txType === 'transfer'
                  ? 'Contoh: Tarik tunai ATM / Top up'
                  : 'Contoh: Makan siang warteg'
              }
              placeholderTextColor={theme.text.secondary}
              style={styles.textInput}
            />
            {filteredTitleSuggestions.length > 0 ? (
              <View style={styles.suggestionsBlock}>
                <Text style={styles.suggestionsHint}>
                  Pernah diketik (ketuk untuk isi):
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.suggestionsRow}
                >
                  {filteredTitleSuggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion}
                      onPress={() => setTitle(suggestion)}
                      style={({ pressed }) => [
                        styles.suggestionChip,
                        pressed && styles.suggestionChipPressed,
                      ]}
                    >
                      <Text style={styles.suggestionChipText} numberOfLines={1}>
                        {suggestion}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </View>

          <View style={styles.sectionBlock}>
            <Text style={styles.fieldLabel}>Catatan (Opsional)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              onFocus={() => setFocusedTextField('note')}
              onBlur={() =>
                setFocusedTextField((prev) => (prev === 'note' ? null : prev))
              }
              placeholder="Tambahkan detail transaksi..."
              placeholderTextColor={theme.text.secondary}
              style={[styles.textInput, styles.noteInput]}
              multiline
              textAlignVertical="top"
            />
            {filteredNoteSuggestions.length > 0 ? (
              <View style={styles.suggestionsBlock}>
                <Text style={styles.suggestionsHint}>
                  Catatan sebelumnya (ketuk untuk isi):
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.suggestionsRow}
                >
                  {filteredNoteSuggestions.map((suggestion) => (
                    <Pressable
                      key={suggestion}
                      onPress={() => setNote(suggestion)}
                      style={({ pressed }) => [
                        styles.suggestionChip,
                        pressed && styles.suggestionChipPressed,
                      ]}
                    >
                      <Text style={styles.suggestionChipText} numberOfLines={1}>
                        {suggestion}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            ) : null}
          </View>

          {/* Bukti Nota / Foto (Multi-foto) */}
          <View style={styles.sectionBlock}>
            <Text style={styles.fieldLabel}>
              Bukti Nota / Foto{' '}
              {resolvedReceipts.length > 0
                ? `(${resolvedReceipts.length} terlampir)`
                : '(Opsional)'}
            </Text>

            {resolvedReceipts.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.receiptStrip}
              >
                {resolvedReceipts.map((item, idx) => (
                  <View key={`${item.stored}-${idx}`} style={styles.receiptThumbWrap}>
                    <Pressable
                      onPress={() => setPreviewReceiptIndex(idx)}
                      style={styles.receiptThumbTap}
                    >
                      <Image
                        source={{ uri: item.preview }}
                        style={styles.receiptThumbImage}
                        resizeMode="cover"
                      />
                    </Pressable>
                    <Pressable
                      onPress={() => handleRemoveReceiptAt(idx)}
                      hitSlop={6}
                      style={styles.receiptThumbRemove}
                      accessibilityRole="button"
                      accessibilityLabel="Hapus foto nota"
                    >
                      <X size={13} color="#FFFFFF" strokeWidth={2.5} />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            <View style={styles.receiptActionRow}>
              <Pressable
                onPress={() => void handlePickFromGallery()}
                disabled={isPickingImage}
                style={({ pressed }) => [
                  styles.receiptPickBtn,
                  pressed && styles.dateButtonPressed,
                ]}
              >
                <ImagePlus
                  size={18}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
                <Text style={styles.receiptPickText}>
                  {resolvedReceipts.length > 0 ? 'Tambah dari Galeri' : 'Pilih dari Galeri'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => void handleTakePhoto()}
                disabled={isPickingImage}
                style={({ pressed }) => [
                  styles.receiptPickBtn,
                  pressed && styles.dateButtonPressed,
                ]}
              >
                <Camera
                  size={18}
                  color={theme.brand.tint}
                  strokeWidth={layout.iconStrokeWidth}
                />
                <Text style={styles.receiptPickText}>
                  {resolvedReceipts.length > 0 ? 'Foto Lagi' : 'Ambil Foto'}
                </Text>
              </Pressable>
            </View>
          </View>

          {txType === 'expense' ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.fieldLabel}>Jenis Kebutuhan (Opsional)</Text>
              <View style={styles.tagRow}>
                {(
                  [
                    { value: 'need', label: 'Kebutuhan' },
                    { value: 'want', label: 'Keinginan' },
                  ] as const
                ).map((item) => {
                  const active = mindfulTag === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      onPress={() =>
                        setMindfulTag((prev) =>
                          prev === item.value ? null : item.value
                        )
                      }
                      style={[
                        styles.mindfulChip,
                        active && styles.mindfulChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.mindfulChipText,
                          active && styles.mindfulChipTextActive,
                        ]}
                      >
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

        </ScrollView>

        <View style={styles.footer}>
          <FormErrorBanner message={errorMsg} />
          <Pressable
            onPress={() => void handleSave()}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.saveButton,
              pressed && styles.saveButtonPressed,
              isSubmitting && styles.saveButtonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={theme.text.onPrimary} />
            ) : (
              <Text style={styles.saveButtonText}>
                {isEditing ? 'Simpan Perubahan' : 'Simpan Transaksi'}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      </View>

      <DatePickerModal
        visible={isDateModalOpen}
        selectedDateStr={dateStr}
        onSelect={setDateStr}
        onClose={() => setIsDateModalOpen(false)}
      />

      <AccountFormModal
        visible={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        onCreated={handleAccountCreated}
      />

      <CategoryFormModal
        visible={isCategoryModalOpen}
        defaultType={activeCategoryType}
        onClose={() => setIsCategoryModalOpen(false)}
        onSaved={(newCatId) => setSelectedCategoryId(newCatId)}
      />

      {/* Bottom Sheet Pemilih Aset */}
      <BottomSheetModal
        visible={assetPickerTarget !== null}
        onClose={() => setAssetPickerTarget(null)}
        maxHeight="78%"
      >
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>
                {assetPickerTarget === 'dest'
                  ? 'Pilih Aset Tujuan'
                  : txType === 'transfer'
                    ? 'Pilih Aset Asal'
                    : 'Pilih Sumber Dana'}
              </Text>
              <View style={styles.inlineActionGroup}>
                <Pressable
                  onPress={() => {
                    const target = assetPickerTarget ?? 'source';
                    setAssetPickerTarget(null);
                    handleOpenQuickAccount(target);
                  }}
                  style={styles.inlineAddButton}
                >
                  <Plus
                    size={14}
                    color={theme.brand.tint}
                    strokeWidth={2.2}
                  />
                  <Text style={styles.inlineAddText}>Tambah Aset</Text>
                </Pressable>
                <Pressable
                  onPress={() => setAssetPickerTarget(null)}
                  hitSlop={8}
                  style={styles.pickerCloseBtn}
                >
                  <X
                    size={20}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {groupedAccounts.map(({ group, items }) => (
                <View key={group.id} style={styles.pickerGroupBlock}>
                  <Text style={styles.pickerGroupTitle}>{group.name}</Text>
                  <View style={styles.pickerGroupCard}>
                    {items.map((acc, index) => {
                      const isDest = assetPickerTarget === 'dest';
                      const isSelected = isDest
                        ? toAccountId === acc.id
                        : accountId === acc.id;
                      const isDisabled = isDest && acc.id === accountId;

                      return (
                        <Pressable
                          key={acc.id}
                          disabled={isDisabled}
                          onPress={() => {
                            if (isDest) {
                              setToAccountId(acc.id);
                            } else {
                              setAccountId(acc.id);
                            }
                            clearValidationError();
                            setAssetPickerTarget(null);
                          }}
                          style={({ pressed }) => [
                            styles.pickerAccountRow,
                            index < items.length - 1 &&
                              styles.pickerAccountRowBorder,
                            isSelected && styles.pickerAccountRowSelected,
                            isDisabled && styles.accountChipDisabled,
                            pressed && !isDisabled && styles.dateButtonPressed,
                          ]}
                        >
                          <View style={styles.pickerAccountInfo}>
                            <Text style={styles.pickerAccountName}>
                              {acc.name}
                            </Text>
                            {acc.note ? (
                              <Text
                                style={styles.pickerAccountNote}
                                numberOfLines={1}
                              >
                                {acc.note}
                              </Text>
                            ) : null}
                          </View>
                          <Text
                            style={[
                              styles.pickerAccountBalance,
                              acc.balance < 0 && {
                                color: theme.semantic.expense,
                              },
                            ]}
                          >
                            {formatIDR(acc.balance)}
                          </Text>
                          {isSelected ? (
                            <Check
                              size={17}
                              color={theme.brand.tint}
                              strokeWidth={2.4}
                            />
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
      </BottomSheetModal>

      {/* Bottom Sheet Pemilih Kategori */}
      <BottomSheetModal
        visible={isCategoryPickerOpen}
        onClose={() => setIsCategoryPickerOpen(false)}
        maxHeight="78%"
      >
            <View style={styles.pickerHeader}>
              <View style={styles.pickerTitleLeft}>
                {pickerParentCategory ? (
                  <Pressable
                    onPress={() => setPickerParentId(null)}
                    hitSlop={8}
                    style={styles.pickerBackBtn}
                  >
                    <ArrowLeft
                      size={18}
                      color={theme.brand.tint}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  </Pressable>
                ) : null}
                <Text style={styles.pickerTitle} numberOfLines={1}>
                  {pickerParentCategory
                    ? pickerParentCategory.name
                    : `Pilih Kategori ${txType === 'income' ? 'Pemasukan' : 'Pengeluaran'}`}
                </Text>
              </View>

              <View style={styles.inlineActionGroup}>
                <Pressable
                  onPress={() => {
                    setIsCategoryPickerOpen(false);
                    navigation.navigate('Categories');
                  }}
                  style={styles.inlineAddButton}
                >
                  <Text style={styles.inlineSecondaryText}>Kelola</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setIsCategoryPickerOpen(false);
                    setIsCategoryModalOpen(true);
                  }}
                  style={styles.inlineAddButton}
                >
                  <Plus
                    size={14}
                    color={theme.brand.tint}
                    strokeWidth={2.2}
                  />
                  <Text style={styles.inlineAddText}>Buat</Text>
                </Pressable>
                <Pressable
                  onPress={() => setIsCategoryPickerOpen(false)}
                  hitSlop={8}
                  style={styles.pickerCloseBtn}
                >
                  <X
                    size={20}
                    color={theme.text.secondary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                </Pressable>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {pickerParentCategory ? (
                <View style={styles.subPickerList}>
                  <Pressable
                    onPress={() => {
                      setSelectedCategoryId(pickerParentCategory.id);
                      clearValidationError();
                      setPickerParentId(null);
                      setIsCategoryPickerOpen(false);
                    }}
                    style={[
                      styles.subPickerRow,
                      selectedCategoryId === pickerParentCategory.id &&
                        styles.subPickerRowSelected,
                    ]}
                  >
                    <View style={styles.selectorIconBadge}>
                      <CategoryIcon
                        name={pickerParentCategory.icon}
                        size={17}
                        color={theme.brand.tint}
                      />
                    </View>
                    <Text style={styles.subPickerName}>
                      Umum ({pickerParentCategory.name})
                    </Text>
                    {selectedCategoryId === pickerParentCategory.id ? (
                      <Check
                        size={17}
                        color={theme.brand.tint}
                        strokeWidth={2.4}
                      />
                    ) : null}
                  </Pressable>

                  {pickerSubCategories.map((sub) => {
                    const active = selectedCategoryId === sub.id;
                    return (
                      <Pressable
                        key={sub.id}
                        onPress={() => {
                          setSelectedCategoryId(sub.id);
                          clearValidationError();
                          setPickerParentId(null);
                          setIsCategoryPickerOpen(false);
                        }}
                        style={[
                          styles.subPickerRow,
                          active && styles.subPickerRowSelected,
                        ]}
                      >
                        <View style={styles.selectorIconBadge}>
                          <CategoryIcon
                            name={sub.icon || pickerParentCategory.icon}
                            size={17}
                            color={theme.brand.tint}
                          />
                        </View>
                        <Text style={styles.subPickerName}>{sub.name}</Text>
                        {active ? (
                          <Check
                            size={17}
                            color={theme.brand.tint}
                            strokeWidth={2.4}
                          />
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : mainCategories.length === 0 ? (
                <Pressable
                  onPress={() => {
                    setIsCategoryPickerOpen(false);
                    setIsCategoryModalOpen(true);
                  }}
                  style={styles.emptyNotice}
                >
                  <Text style={styles.emptyNoticeText}>
                    Belum ada kategori tersedia. Ketuk untuk membuat kategori baru.
                  </Text>
                </Pressable>
              ) : (
                <View style={styles.categoryGrid}>
                  {mainCategories.map((cat) => {
                    const childList = subCategoriesByParent.get(cat.id) ?? [];
                    const isSelected =
                      selectedCategoryId === cat.id ||
                      selectedCategory?.parent_id === cat.id;

                    return (
                      <Pressable
                        key={cat.id}
                        onPress={() => {
                          if (cat.sub_enabled === 1 && childList.length > 0) {
                            setPickerParentId(cat.id);
                            return;
                          }
                          setSelectedCategoryId(cat.id);
                          clearValidationError();
                          setIsCategoryPickerOpen(false);
                        }}
                        style={[
                          styles.categoryTile,
                          isSelected && styles.categoryTileSelected,
                        ]}
                      >
                        <View
                          style={[
                            styles.categoryIconCircle,
                            isSelected && styles.categoryIconCircleSelected,
                          ]}
                        >
                          <CategoryIcon
                            name={cat.icon}
                            size={18}
                            color={
                              isSelected
                                ? theme.text.onPrimary
                                : theme.brand.tint
                            }
                          />
                        </View>
                        <Text
                          style={[
                            styles.categoryTileText,
                            isSelected && styles.categoryTileTextSelected,
                          ]}
                          numberOfLines={2}
                        >
                          {cat.name}
                        </Text>
                        {cat.sub_enabled === 1 && childList.length > 0 ? (
                          <Text style={styles.categorySubCount}>
                            {childList.length} sub ›
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </ScrollView>
      </BottomSheetModal>

      <CalculatorSheetModal
        visible={isCalcOpen}
        initialAmount={parseSplitCurrencyInput(amountText, centText)}
        accentColor={accentColor}
        onApply={(amount) => {
          clearValidationError();
          const split = splitCurrencyAmount(amount);
          setAmountText(split.intText);
          setCentText(split.centText);
        }}
        onClose={() => setIsCalcOpen(false)}
      />

      <Modal
        visible={activePreviewItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewReceiptIndex(null)}
      >
        <View style={styles.previewBackdrop}>
          <View style={styles.previewTopBar}>
            <Text style={styles.previewCounterText}>
              {previewReceiptIndex !== null
                ? `${previewReceiptIndex + 1} / ${resolvedReceipts.length}`
                : ''}
            </Text>
            <View style={styles.previewTopActions}>
              {previewReceiptIndex !== null ? (
                <Pressable
                  onPress={() => handleRemoveReceiptAt(previewReceiptIndex)}
                  style={styles.previewActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Hapus foto ini"
                >
                  <Trash2 size={20} color="#FFFFFF" strokeWidth={2.1} />
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => setPreviewReceiptIndex(null)}
                style={styles.previewActionBtn}
                accessibilityRole="button"
                accessibilityLabel="Tutup pratinjau"
              >
                <X size={22} color="#FFFFFF" strokeWidth={2.2} />
              </Pressable>
            </View>
          </View>

          {activePreviewItem ? (
            <Image
              source={{ uri: activePreviewItem.preview }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : null}

          {resolvedReceipts.length > 1 && previewReceiptIndex !== null ? (
            <View style={styles.previewNavRow}>
              <Pressable
                disabled={previewReceiptIndex === 0}
                onPress={() =>
                  setPreviewReceiptIndex((prev) =>
                    prev !== null && prev > 0 ? prev - 1 : prev
                  )
                }
                style={[
                  styles.previewNavBtn,
                  previewReceiptIndex === 0 && styles.previewNavBtnDisabled,
                ]}
              >
                <ChevronLeft size={22} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.previewNavText}>Sebelumnya</Text>
              </Pressable>
              <Pressable
                disabled={previewReceiptIndex >= resolvedReceipts.length - 1}
                onPress={() =>
                  setPreviewReceiptIndex((prev) =>
                    prev !== null && prev < resolvedReceipts.length - 1
                      ? prev + 1
                      : prev
                  )
                }
                style={[
                  styles.previewNavBtn,
                  previewReceiptIndex >= resolvedReceipts.length - 1 &&
                    styles.previewNavBtnDisabled,
                ]}
              >
                <Text style={styles.previewNavText}>Berikutnya</Text>
                <ChevronRight size={22} color="#FFFFFF" strokeWidth={2.2} />
              </Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: theme.surface.background,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border.default,
      backgroundColor: theme.surface.card,
    },
    headerIconButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerIconPlaceholder: {
      width: 36,
      height: 36,
    },
    headerTitle: {
      ...typography.screenTitle,
      fontSize: 18,
      color: theme.text.primary,
    },
    scrollContent: {
      padding: spacing.lg,
      paddingBottom: spacing['2xl'],
    },
    segmentedControl: {
      flexDirection: 'row',
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      padding: 4,
      marginBottom: spacing.lg,
    },
    segmentItem: {
      flex: 1,
      paddingVertical: spacing.sm + 2,
      borderRadius: radius.input - 2,
      alignItems: 'center',
    },
    segmentItemActive: {
      backgroundColor: theme.brand.primary,
    },
    segmentText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    segmentTextActive: {
      color: theme.text.onPrimary,
    },
    amountCard: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.lg,
      marginBottom: spacing.lg,
    },
    amountHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    calcTriggerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.brand.softBg,
      borderWidth: 1,
      borderColor: theme.brand.softBorder,
      borderRadius: radius.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    calcTriggerPressed: {
      opacity: 0.72,
    },
    calcTriggerText: {
      ...typography.bodyCaption,
      fontSize: 11.5,
      fontWeight: '700',
      color: theme.brand.tint,
    },
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.xs,
    },
    currencyPrefix: {
      fontSize: 22,
      fontWeight: '700',
      marginRight: spacing.sm,
    },
    amountInput: {
      flex: 1,
      fontSize: 28,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      paddingVertical: 4,
      paddingHorizontal: 2,
    },
    amountCentComma: {
      fontSize: 28,
      fontWeight: '700',
      marginLeft: 1,
    },
    amountCentInput: {
      width: 44,
      fontSize: 28,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      paddingVertical: 4,
      paddingHorizontal: 1,
    },
    sectionBlock: {
      marginBottom: spacing.lg,
    },
    sectionLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    fieldLabel: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
      marginBottom: spacing.xs,
    },
    inlineActionGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    inlineAddButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: 2,
      paddingHorizontal: spacing.xs,
    },
    inlineSecondaryText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    inlineAddText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    dateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    dateButtonPressed: {
      backgroundColor: theme.surface.subtle,
    },
    dateButtonText: {
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    chipRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingVertical: 2,
    },
    emptyNotice: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.brand.accent,
      padding: spacing.md,
    },
    emptyNoticeText: {
      ...typography.bodyCaption,
      color: theme.text.primary,
      textAlign: 'center',
    },
    accountChipDisabled: {
      opacity: 0.4,
    },
    selectorCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md - 2,
    },
    selectorIconBadge: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: theme.brand.softBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    selectorTextBlock: {
      flex: 1,
    },
    selectorTitle: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    selectorPlaceholder: {
      fontWeight: '500',
      color: theme.text.secondary,
    },
    selectorSubtitle: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 1,
    },
    pickerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
      gap: spacing.sm,
    },
    pickerTitleLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flex: 1,
    },
    pickerBackBtn: {
      padding: 4,
    },
    pickerTitle: {
      ...typography.screenTitle,
      fontSize: 17,
      color: theme.text.primary,
      flexShrink: 1,
    },
    pickerCloseBtn: {
      padding: 4,
    },
    pickerGroupBlock: {
      marginBottom: spacing.md,
    },
    pickerGroupTitle: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: theme.text.secondary,
      marginBottom: spacing.xs,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    pickerGroupCard: {
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
    },
    pickerAccountRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
    },
    pickerAccountRowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    pickerAccountRowSelected: {
      backgroundColor: theme.brand.softBg,
    },
    pickerAccountInfo: {
      flex: 1,
    },
    pickerAccountName: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    pickerAccountNote: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: 1,
    },
    pickerAccountBalance: {
      ...typography.amountRow,
      fontSize: 13,
      color: theme.text.primary,
    },
    subPickerList: {
      gap: spacing.xs,
    },
    subPickerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm + 2,
    },
    subPickerRowSelected: {
      backgroundColor: theme.brand.softBg,
      borderColor: theme.brand.tint,
    },
    subPickerName: {
      flex: 1,
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.primary,
    },
    categorySubCount: {
      ...typography.bodyCaption,
      fontSize: 10,
      color: theme.text.secondary,
      marginTop: 2,
    },
    categoryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    categoryTile: {
      width: '31.5%',
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
    },
    categoryTileSelected: {
      borderColor: theme.brand.tint,
      backgroundColor: theme.brand.softBg,
    },
    categoryIconCircle: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    categoryIconCircleSelected: {
      backgroundColor: theme.brand.primary,
    },
    categoryTileText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontWeight: '500',
      color: theme.text.primary,
      textAlign: 'center',
    },
    categoryTileTextSelected: {
      fontWeight: '700',
      color: theme.brand.tint,
    },
    textInput: {
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      ...typography.bodyTitle,
      color: theme.text.primary,
    },
    noteInput: {
      minHeight: 80,
    },
    suggestionsBlock: {
      marginTop: spacing.xs + 2,
    },
    suggestionsHint: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.text.secondary,
      marginBottom: 4,
    },
    suggestionsRow: {
      flexDirection: 'row',
      gap: spacing.xs + 2,
    },
    suggestionChip: {
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      maxWidth: 220,
    },
    suggestionChipPressed: {
      backgroundColor: theme.brand.softBg,
      borderColor: theme.brand.tint,
    },
    suggestionChipText: {
      ...typography.bodyCaption,
      fontSize: 12,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    receiptActionRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    receiptPickBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs + 2,
      backgroundColor: theme.surface.card,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
    },
    receiptPickText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    receiptStrip: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingBottom: spacing.sm,
    },
    receiptThumbWrap: {
      position: 'relative',
      width: 80,
      height: 80,
    },
    receiptThumbTap: {
      width: 80,
      height: 80,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      overflow: 'hidden',
      backgroundColor: theme.surface.subtle,
    },
    receiptThumbImage: {
      width: '100%',
      height: '100%',
    },
    receiptThumbRemove: {
      position: 'absolute',
      top: 4,
      right: 4,
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: 'rgba(192, 86, 75, 0.92)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.92)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    previewTopBar: {
      position: 'absolute',
      top: 44,
      left: 20,
      right: 20,
      zIndex: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    previewCounterText: {
      fontSize: 15,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: '#FFFFFF',
    },
    previewTopActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    previewActionBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: 'rgba(255,255,255,0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    previewImage: {
      width: '100%',
      height: '72%',
    },
    previewNavRow: {
      position: 'absolute',
      bottom: 40,
      left: 20,
      right: 20,
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    previewNavBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      backgroundColor: 'rgba(255,255,255,0.18)',
    },
    previewNavBtnDisabled: {
      opacity: 0.35,
    },
    previewNavText: {
      fontSize: 13,
      fontWeight: '600',
      color: '#FFFFFF',
    },
    tagRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    mindfulChip: {
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.card,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    mindfulChipActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    mindfulChipText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    mindfulChipTextActive: {
      color: theme.text.onPrimary,
    },
    cardErrorBorder: {
      borderColor: theme.semantic.expense,
      borderWidth: 1.5,
    },
    errorText: {
      ...typography.bodyCaption,
      fontSize: 13,
      color: theme.semantic.expense,
      marginTop: spacing.xs,
    },
    footer: {
      padding: spacing.lg,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: theme.border.default,
      backgroundColor: theme.surface.card,
    },
    saveButton: {
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: spacing.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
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
  });
