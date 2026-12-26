import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Trash2, X } from 'lucide-react-native';
import type { NalraDialogConfig } from '../store/useDialogStore';
import { useFinanceStore } from '../store/useFinanceStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { AccountGroup, AccountGroupType } from '../types/finance';
import { BottomSheetModal } from './BottomSheetModal';
import { FormErrorBanner } from './FormErrorBanner';
import { NalraInlineDialog } from './NalraDialogModal';

interface AccountGroupFormModalProps {
  visible: boolean;
  group?: AccountGroup | null;
  onClose: () => void;
  onSaved?: (groupId: number) => void;
}

export function AccountGroupFormModal({
  visible,
  group = null,
  onClose,
  onSaved,
}: AccountGroupFormModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const addAccountGroup = useFinanceStore((s) => s.addAccountGroup);
  const editAccountGroup = useFinanceStore((s) => s.editAccountGroup);
  const removeAccountGroup = useFinanceStore((s) => s.removeAccountGroup);

  const isEditing = Boolean(group);

  const nameInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [nameError, setNameError] = useState(false);
  const [name, setName] = useState('');
  const [groupType, setGroupType] = useState<AccountGroupType>('asset');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [inlineDialog, setInlineDialog] = useState<NalraDialogConfig | null>(
    null
  );

  useEffect(() => {
    if (!visible) {
      return;
    }
    setErrorMsg(null);
    setNameError(false);
    if (group) {
      setName(group.name);
      setGroupType(group.type);
    } else {
      setName('');
      setGroupType('asset');
    }
  }, [visible, group]);

  const handleSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError(true);
      setErrorMsg('Nama jenis aset wajib diisi.');
      nameInputRef.current?.focus();
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);
    setNameError(false);
    try {
      if (group) {
        await editAccountGroup(group.id, {
          name: trimmed,
          type: groupType,
        });
        onSaved?.(group.id);
      } else {
        const createdId = await addAccountGroup({
          name: trimmed,
          type: groupType,
        });
        onSaved?.(createdId);
      }
      onClose();
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Gagal menyimpan jenis aset.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    if (!group) {
      return;
    }
    setInlineDialog({
      title: 'Hapus Jenis Aset?',
      message: `Jenis aset "${group.name}" akan dihapus. Jenis aset hanya dapat dihapus jika tidak ada aset/dompet yang menggunakannya.`,
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsSaving(true);
              setErrorMsg(null);
    setNameError(false);
              try {
                await removeAccountGroup(group.id);
                onClose();
              } catch (error) {
                setErrorMsg(
                  error instanceof Error
                    ? error.message
                    : 'Gagal menghapus jenis aset.'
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
      maxHeight="85%"
      keyboardAvoiding
      overlayContent={
        <NalraInlineDialog
          config={inlineDialog}
          onDismiss={() => setInlineDialog(null)}
        />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>
          {isEditing ? 'Edit Jenis Aset' : 'Tambah Jenis Aset'}
        </Text>
        <View style={styles.headerActions}>
          {isEditing ? (
            <Pressable
              onPress={handleDelete}
              hitSlop={10}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Hapus jenis aset"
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

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.label}>Sifat Saldo</Text>
        <View style={styles.typeRow}>
          {(
            [
              { value: 'asset', label: 'Aset / Harta' },
              { value: 'liability', label: 'Utang / Liabilitas' },
            ] as const
          ).map((opt) => {
            const active = groupType === opt.value;
            return (
              <Pressable
                key={opt.value}
                onPress={() => setGroupType(opt.value)}
                style={[styles.typeChip, active && styles.typeChipActive]}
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

        <Text style={styles.label}>Nama Jenis Aset</Text>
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
          placeholder="Contoh: E-Wallet, Deposito, Emas, Cicilan"
          placeholderTextColor={theme.text.secondary}
          style={[styles.input, nameError && styles.inputError]}
          autoFocus={!isEditing}
        />

        <Text style={styles.helperText}>
          {groupType === 'liability'
            ? 'Kelompok Utang / Liabilitas otomatis bernilai negatif dalam perhitungan Aset Bersih.'
            : 'Kelompok Aset / Harta menambah total kekayaan pada ringkasan Aset Bersih.'}
        </Text>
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
              {isEditing ? 'Simpan Perubahan' : 'Simpan Jenis Aset'}
            </Text>
          )}
        </Pressable>
      </View>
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
    typeRow: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    typeChip: {
      flex: 1,
      paddingVertical: spacing.sm + 2,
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
    helperText: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: spacing.xs + 2,
      lineHeight: 17,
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
    inputError: {
      borderColor: theme.semantic.expense,
      borderWidth: 1.5,
    },
    sheetFooter: {
      paddingTop: spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: theme.border.default,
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
