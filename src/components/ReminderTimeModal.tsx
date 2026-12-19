import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { BellRing, Minus, Plus, X } from 'lucide-react-native';
import { BottomSheetModal } from './BottomSheetModal';
import {
  formatReminderTime,
  sendTestReminderNotification,
} from '../services/reminderService';
import { showNalraDialog } from '../store/useDialogStore';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface ReminderTimeModalProps {
  visible: boolean;
  hour: number;
  minute: number;
  onSave: (hour: number, minute: number) => void;
  onClose: () => void;
}

const PRESET_TIMES: ReadonlyArray<{ hour: number; minute: number }> = [
  { hour: 8, minute: 0 },
  { hour: 12, minute: 0 },
  { hour: 19, minute: 0 },
  { hour: 20, minute: 0 },
  { hour: 21, minute: 0 },
  { hour: 22, minute: 0 },
];

export function ReminderTimeModal({
  visible,
  hour,
  minute,
  onSave,
  onClose,
}: ReminderTimeModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [draftHour, setDraftHour] = useState(hour);
  const [draftMinute, setDraftMinute] = useState(minute);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    if (visible) {
      setDraftHour(hour);
      setDraftMinute(minute);
    }
  }, [visible, hour, minute]);

  const stepHour = (delta: number) => {
    setDraftHour((prev) => (prev + delta + 24) % 24);
  };

  const stepMinute = (delta: number) => {
    setDraftMinute((prev) => (prev + delta + 60) % 60);
  };

  const handleTestNotification = async () => {
    if (isTesting) {
      return;
    }
    setIsTesting(true);
    try {
      const sent = await sendTestReminderNotification();
      if (!sent) {
        showNalraDialog({
          title: 'Izin Notifikasi Diperlukan',
          message:
            'Aktifkan izin notifikasi untuk Nalra di Pengaturan HP agar pengingat bisa muncul.',
          tone: 'warning',
        });
        return;
      }
      showNalraDialog({
        title: 'Notifikasi Uji Terkirim',
        message: 'Notifikasi contoh akan muncul dalam sekitar 2 detik.',
        tone: 'success',
      });
    } catch (error) {
      console.warn('[Nalra Reminder] Tes notifikasi gagal:', error);
      const message =
        error instanceof Error && error.message.trim()
          ? error.message
          : 'Pastikan notifikasi tidak diblokir oleh sistem perangkat.';
      showNalraDialog({
        title: 'Gagal Mengirim Notifikasi Uji',
        message,
        tone: 'warning',
      });
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <BottomSheetModal visible={visible} onClose={onClose} maxHeight="82%">
      <View style={styles.sheet}>
        <View style={styles.handle} />
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>Atur Jam Pengingat</Text>
            <Text style={styles.subtitle}>
              Muncul hanya jika kamu belum mencatat transaksi hari itu.
            </Text>
          </View>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Tutup pengaturan jam"
          >
            <X
              size={18}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <View style={styles.pickerBox}>
          <View style={styles.unitCol}>
            <Pressable
              onPress={() => stepHour(1)}
              style={({ pressed }) => [
                styles.stepBtn,
                pressed && styles.stepBtnPressed,
              ]}
              hitSlop={6}
              accessibilityLabel="Tambah jam"
            >
              <Plus size={18} color={theme.text.primary} strokeWidth={2.2} />
            </Pressable>
            <Text style={styles.unitValue}>
              {String(draftHour).padStart(2, '0')}
            </Text>
            <Text style={styles.unitLabel}>Jam</Text>
            <Pressable
              onPress={() => stepHour(-1)}
              style={({ pressed }) => [
                styles.stepBtn,
                pressed && styles.stepBtnPressed,
              ]}
              hitSlop={6}
              accessibilityLabel="Kurangi jam"
            >
              <Minus size={18} color={theme.text.primary} strokeWidth={2.2} />
            </Pressable>
          </View>

          <Text style={styles.colon}>:</Text>

          <View style={styles.unitCol}>
            <Pressable
              onPress={() => stepMinute(5)}
              style={({ pressed }) => [
                styles.stepBtn,
                pressed && styles.stepBtnPressed,
              ]}
              hitSlop={6}
              accessibilityLabel="Tambah 5 menit"
            >
              <Plus size={18} color={theme.text.primary} strokeWidth={2.2} />
            </Pressable>
            <Text style={styles.unitValue}>
              {String(draftMinute).padStart(2, '0')}
            </Text>
            <Text style={styles.unitLabel}>Menit</Text>
            <Pressable
              onPress={() => stepMinute(-5)}
              style={({ pressed }) => [
                styles.stepBtn,
                pressed && styles.stepBtnPressed,
              ]}
              hitSlop={6}
              accessibilityLabel="Kurangi 5 menit"
            >
              <Minus size={18} color={theme.text.primary} strokeWidth={2.2} />
            </Pressable>
          </View>
        </View>

        <Text style={styles.presetLabel}>Pilihan Cepat</Text>
        <View style={styles.presetGrid}>
          {PRESET_TIMES.map((preset) => {
            const active =
              draftHour === preset.hour && draftMinute === preset.minute;
            return (
              <Pressable
                key={`${preset.hour}:${preset.minute}`}
                onPress={() => {
                  setDraftHour(preset.hour);
                  setDraftMinute(preset.minute);
                }}
                style={[styles.presetChip, active && styles.presetChipActive]}
              >
                <Text
                  style={[
                    styles.presetChipText,
                    active && styles.presetChipTextActive,
                  ]}
                >
                  {formatReminderTime(preset.hour, preset.minute)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => void handleTestNotification()}
          disabled={isTesting}
          style={({ pressed }) => [
            styles.testButton,
            pressed && styles.testButtonPressed,
          ]}
        >
          <BellRing
            size={16}
            color={theme.brand.tint}
            strokeWidth={layout.iconStrokeWidth}
          />
          <Text style={styles.testButtonText}>
            {isTesting ? 'Mengirim...' : 'Tes Notifikasi Sekarang'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => onSave(draftHour, draftMinute)}
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.saveButtonPressed,
          ]}
        >
          <Text style={styles.saveButtonText}>
            Simpan ({formatReminderTime(draftHour, draftMinute)})
          </Text>
        </Pressable>
      </View>
    </BottomSheetModal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    sheet: {
      paddingHorizontal: spacing.xl,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl,
    },
    handle: {
      alignSelf: 'center',
      width: 38,
      height: 4,
      borderRadius: radius.pill,
      backgroundColor: theme.border.default,
      marginBottom: spacing.md,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.md,
      marginBottom: spacing.lg,
    },
    headerTextWrap: {
      flex: 1,
    },
    title: {
      ...typography.bodyTitle,
      fontSize: 18,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: 4,
    },
    subtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      lineHeight: 18,
    },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: theme.surface.subtle,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    },
    pickerBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xl,
      backgroundColor: theme.surface.subtle,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingVertical: spacing.lg,
      paddingHorizontal: spacing.xl,
      marginBottom: spacing.lg,
    },
    unitCol: {
      alignItems: 'center',
      gap: spacing.sm,
      minWidth: 82,
    },
    stepBtn: {
      width: 44,
      height: 36,
      borderRadius: radius.button,
      backgroundColor: theme.surface.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepBtnPressed: {
      opacity: 0.7,
    },
    unitValue: {
      fontSize: 38,
      fontWeight: '700',
      color: theme.text.primary,
      fontVariant: ['tabular-nums'],
      lineHeight: 44,
    },
    unitLabel: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginTop: -6,
    },
    colon: {
      fontSize: 34,
      fontWeight: '700',
      color: theme.text.secondary,
      marginBottom: 14,
    },
    presetLabel: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      fontWeight: '600',
      marginBottom: spacing.sm,
    },
    presetGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    presetChip: {
      paddingVertical: 8,
      paddingHorizontal: 14,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      borderWidth: 1,
      borderColor: theme.border.default,
    },
    presetChipActive: {
      backgroundColor: theme.brand.primary,
      borderColor: theme.brand.primary,
    },
    presetChipText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.text.primary,
      fontVariant: ['tabular-nums'],
    },
    presetChipTextActive: {
      color: theme.text.onPrimary,
    },
    testButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      paddingVertical: 12,
      borderRadius: radius.button,
      borderWidth: 1,
      borderColor: theme.border.default,
      backgroundColor: theme.surface.subtle,
      marginBottom: spacing.sm,
    },
    testButtonPressed: {
      opacity: 0.75,
    },
    testButtonText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    saveButton: {
      backgroundColor: theme.brand.primary,
      paddingVertical: 14,
      borderRadius: radius.button,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveButtonPressed: {
      opacity: 0.85,
    },
    saveButtonText: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: theme.text.onPrimary,
      fontVariant: ['tabular-nums'],
    },
  });
