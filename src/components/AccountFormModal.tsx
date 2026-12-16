import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import { Archive, RotateCcw, Trash2, X } from 'lucide-react-native';
import { getAccountTransactionCount } from '../database/queries';
import type { NalraDialogConfig } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { AccountWithGroup } from '../types/finance';
import {
  formatIntegerCurrencyInput,
  parseSplitCurrencyInput,
  splitCurrencyAmount,
} from '../utils/currency';
import { NalraInlineDialog } from './NalraDialogModal';

interface AccountFormModalProps {
  visible: boolean;
  account?: AccountWithGroup | null;
  onClose: () => void;
  onCreated?: (accountId: number) => void;
}

export function AccountFormModal({
  visible,
  account = null,
  onClose,
  onCreated,
}: AccountFormModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const accountGroups = useFinanceStore((s) => s.accountGroups);
  const addAccount = useFinanceStore((s) => s.addAccount);
  const editAccount = useFinanceStore((s) => s.editAccount);
  const archiveAccountById = useFinanceStore((s) => s.archiveAccountById);
  const removeAccountPermanently = useFinanceStore(
    (s) => s.removeAccountPermanently
  );

  const isEditing = Boolean(account);
  const isArchived = account ? account.is_archived !== 0 : false;

  const [selectedGroupId, setSelectedGroupId] = useState<number>(0);
  const [name, setName] = useState('');
  const [balanceText, setBalanceText] = useState('');
  const [centText, setCentText] = useState('00');
  const [isNegative, setIsNegative] = useState(false);
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [inlineDialog, setInlineDialog] = useState<NalraDialogConfig | null>(
    null
  );

  const intInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const centInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!visible) {
      return;
    }

    setErrorMsg(null);
    if (account) {
      setSelectedGroupId(account.group_id);
      setName(account.name);
      const parts = splitCurrencyAmount(account.balance);
      setBalanceText(parts.intText);
      setCentText(parts.centText);
      setIsNegative(account.balance < 0);
      setNote(account.note ?? '');
    } else {
      const defaultGroup = accountGroups[0];
      setSelectedGroupId(defaultGroup?.id ?? 0);
      setName('');
      setBalanceText('');
      setCentText('00');
      setIsNegative(defaultGroup?.type === 'liability');
      setNote('');
    }
  }, [visible, account, accountGroups]);

  const handleSelectGroup = (groupId: number) => {
    setSelectedGroupId(groupId);
    if (!isEditing) {
      const group = accountGroups.find((g) => g.id === groupId);
      setIsNegative(group?.type === 'liability');
    }
  };

  const handleBalanceChange = (raw: string) => {
    if (raw.includes(',')) {
      const [intPart] = raw.split(',');
      setBalanceText(formatIntegerCurrencyInput(intPart ?? ''));
      centInputRef.current?.focus();
      return;
    }
    setBalanceText(formatIntegerCurrencyInput(raw));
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

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg('Nama aset wajib diisi.');
      return;
    }

    const groupId = selectedGroupId || accountGroups[0]?.id;
    if (!groupId) {
      setErrorMsg('Jenis aset belum tersedia.');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    try {
      const magnitude = parseSplitCurrencyInput(balanceText, centText);
      const signedBalance = isNegative && magnitude > 0 ? -magnitude : magnitude;

      if (account) {
        await editAccount(account.id, {
          group_id: groupId,
          name: trimmed,
          balance: signedBalance,
          note: note.trim() || null,
        });
      } else {
        const createdId = await addAccount({
          group_id: groupId,
          name: trimmed,
          initial_balance: signedBalance,
          note: note.trim() || null,
        });
        onCreated?.(createdId);
      }
      onClose();
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal menyimpan aset.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleArchive = () => {
    if (!account) {
      return;
    }

    if (isArchived) {
      void (async () => {
        setIsSaving(true);
        try {
          await archiveAccountById(account.id, false);
          onClose();
        } catch (error) {
          setErrorMsg(
            error instanceof Error
              ? error.message
              : 'Gagal memulihkan aset.'
          );
          setIsSaving(false);
        }
      })();
      return;
    }

    setInlineDialog({
      title: 'Arsipkan Aset?',
      message: `Aset "${account.name}" akan dipindahkan ke bagian "Aset Diarsipkan" di bawah daftar aset dan tidak dihitung dalam Aset Bersih. Anda dapat memulihkannya kapan saja.`,
      tone: 'warning',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Arsipkan',
          onPress: () => {
            void (async () => {
              setIsSaving(true);
              try {
                await archiveAccountById(account.id, true);
                onClose();
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal mengarsipkan aset.'
                );
                setIsSaving(false);
              }
            })();
          },
        },
      ],
    });
  };

  const handlePermanentDelete = async () => {
    if (!account) {
      return;
    }

    let txCount = 0;
    try {
      txCount = await getAccountTransactionCount(account.id);
    } catch {
      txCount = 0;
    }

    const detail =
      txCount > 0
        ? `Aset "${account.name}" memiliki ${txCount} catatan transaksi. Menghapus permanen akan menghapus aset ini beserta transaksinya (saldo aset lain tetap aman dan tidak berubah).`
        : `Hapus aset "${account.name}" secara permanen? Tindakan ini tidak dapat dibatalkan.`;

    setInlineDialog({
      title: 'Hapus Permanen Aset?',
      message: detail,
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus Permanen',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSaving(true);
              try {
                await removeAccountPermanently(account.id);
                onClose();
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus aset.'
                );
                setIsSaving(false);
              }
            })();
          },
        },
      ],
    });
  };

  const selectedGroup = accountGroups.find((g) => g.id === selectedGroupId);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isEditing ? 'Edit Aset' : 'Tambah Aset'}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} style={styles.iconBtn}>
              <X
                size={20}
                color={theme.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Jenis Aset</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.groupRow}
            >
              {accountGroups.map((group) => {
                const active = group.id === selectedGroupId;
                return (
                  <Pressable
                    key={group.id}
                    onPress={() => handleSelectGroup(group.id)}
                    style={[styles.groupChip, active && styles.groupChipActive]}
                  >
                    <Text
                      style={[
                        styles.groupChipText,
                        active && styles.groupChipTextActive,
                      ]}
                    >
                      {group.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.label}>Nama Aset</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Contoh: Uang Tunai, BCA, GoPay, Bibit"
              placeholderTextColor={theme.text.secondary}
              style={styles.input}
              autoFocus={!isEditing}
            />

            <View style={styles.balanceHeaderRow}>
              <Text style={styles.label}>
                {isEditing ? 'Saldo Saat Ini (Sesuaikan)' : 'Saldo Awal (Opsional)'}
              </Text>
              <Pressable
                onPress={() => setIsNegative((prev) => !prev)}
                style={[
                  styles.signToggle,
                  isNegative && styles.signToggleNegative,
                ]}
              >
                <Text
                  style={[
                    styles.signToggleText,
                    isNegative && styles.signToggleTextNegative,
                  ]}
                >
                  {isNegative ? '− Utang / Minus' : '+ Saldo Positif'}
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={() => intInputRef.current?.focus()}
              style={styles.amountInputRow}
            >
              <Text
                style={[
                  styles.currencyPrefix,
                  isNegative && { color: theme.semantic.expense },
                ]}
              >
                {isNegative ? '-Rp' : 'Rp'}
              </Text>
              <TextInput
                ref={intInputRef}
                value={balanceText}
                onChangeText={handleBalanceChange}
                placeholder="0"
                placeholderTextColor={theme.text.secondary}
                keyboardType="decimal-pad"
                style={[
                  styles.amountInput,
                  isNegative && { color: theme.semantic.expense },
                ]}
              />
              <Text
                style={[
                  styles.centComma,
                  isNegative && { color: theme.semantic.expense },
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
                placeholderTextColor={theme.text.secondary}
                keyboardType="number-pad"
                maxLength={2}
                selectTextOnFocus
                style={[
                  styles.centInput,
                  isNegative && { color: theme.semantic.expense },
                ]}
              />
            </Pressable>
            {selectedGroup?.type === 'liability' ? (
              <Text style={styles.helperText}>
                Aset pinjaman/utang bernilai minus agar Aset Bersih terhitung otomatis.
              </Text>
            ) : null}

            <Text style={styles.label}>Catatan Aset (Opsional)</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Contoh: No. rek 123456, rekening gaji, atau dana darurat"
              placeholderTextColor={theme.text.secondary}
              style={styles.input}
            />

            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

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
                  {isEditing ? 'Simpan Perubahan' : 'Simpan Aset'}
                </Text>
              )}
            </Pressable>

            {isEditing ? (
              <View style={styles.secondaryActionsRow}>
                <Pressable
                  onPress={handleToggleArchive}
                  disabled={isSaving}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.secondaryBtnPressed,
                  ]}
                >
                  {isArchived ? (
                    <RotateCcw
                      size={16}
                      color={theme.brand.tint}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  ) : (
                    <Archive
                      size={16}
                      color={theme.text.secondary}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                  )}
                  <Text
                    style={[
                      styles.secondaryBtnText,
                      isArchived && { color: theme.brand.tint },
                    ]}
                  >
                    {isArchived ? 'Pulihkan Aset' : 'Arsipkan'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => void handlePermanentDelete()}
                  disabled={isSaving}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    styles.deleteBtn,
                    pressed && styles.deleteBtnPressed,
                  ]}
                >
                  <Trash2
                    size={16}
                    color={theme.semantic.expense}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                  <Text style={styles.deleteBtnText}>Hapus Permanen</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>

      <NalraInlineDialog
        config={inlineDialog}
        onDismiss={() => setInlineDialog(null)}
      />
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'flex-end',
    },
    sheet: {
      maxHeight: '90%',
      backgroundColor: theme.surface.card,
      borderTopLeftRadius: radius.card + 4,
      borderTopRightRadius: radius.card + 4,
      padding: spacing.xl,
      borderTopWidth: 1,
      borderColor: theme.border.default,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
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
    label: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
      marginBottom: spacing.xs,
      marginTop: spacing.md,
    },
    balanceHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    signToggle: {
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: theme.semantic.incomeBg,
    },
    signToggleNegative: {
      backgroundColor: theme.semantic.expenseBg,
    },
    signToggleText: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.semantic.income,
    },
    signToggleTextNegative: {
      color: theme.semantic.expense,
    },
    groupRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      paddingBottom: spacing.xs,
    },
    groupChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
    },
    groupChipActive: {
      backgroundColor: theme.brand.primary,
    },
    groupChipText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.primary,
    },
    groupChipTextActive: {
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
    amountInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
    },
    currencyPrefix: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: theme.text.secondary,
      marginRight: spacing.sm,
    },
    amountInput: {
      minWidth: 20,
      flexShrink: 1,
      paddingVertical: spacing.md,
      paddingHorizontal: 0,
      ...typography.amountRow,
      color: theme.text.primary,
    },
    centComma: {
      ...typography.amountRow,
      color: theme.text.secondary,
      marginLeft: 1,
    },
    centInput: {
      width: 30,
      paddingVertical: spacing.md,
      paddingHorizontal: 0,
      ...typography.amountRow,
      color: theme.text.secondary,
    },
    helperText: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: spacing.xs,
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
      marginTop: spacing.xl,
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
    secondaryActionsRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    secondaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: spacing.md,
      borderRadius: radius.button,
      borderWidth: 1,
      borderColor: theme.border.default,
      backgroundColor: theme.surface.background,
    },
    secondaryBtnPressed: {
      backgroundColor: theme.surface.subtle,
    },
    secondaryBtnText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    deleteBtn: {
      borderColor: theme.semantic.expenseBorder,
      backgroundColor: theme.semantic.expenseBg,
    },
    deleteBtnPressed: {
      opacity: 0.85,
    },
    deleteBtnText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.semantic.expense,
    },
  });
