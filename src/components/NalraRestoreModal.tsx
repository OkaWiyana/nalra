import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  FolderSync,
  RefreshCw,
  Smartphone,
  X,
} from 'lucide-react-native';
import type { PreparedNalraBackup } from '../database/backupService';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { NalraRestoreMode } from '../types/finance';
import { formatFullDate, formatTime, toDateStr } from '../utils/date';

interface NalraRestoreModalProps {
  visible: boolean;
  prepared: PreparedNalraBackup | null;
  onSelectMode: (mode: NalraRestoreMode) => void;
  onClose: () => void;
}

export function NalraRestoreModal({
  visible,
  prepared,
  onSelectMode,
  onClose,
}: NalraRestoreModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  if (!prepared) {
    return null;
  }

  const exportedText = prepared.exportedAt
    ? `${formatFullDate(toDateStr(new Date(prepared.exportedAt)))} • ${formatTime(prepared.exportedAt)}`
    : 'Format database (.db)';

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
            <View style={styles.titleRow}>
              <FolderSync
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
              <Text style={styles.title}>Pulihkan Cadangan Nalra</Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
            >
              <X
                size={20}
                color={theme.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            File cadangan siap diproses ({exportedText}).
          </Text>

          <View style={styles.previewBox}>
            <View style={styles.previewCol}>
              <Text style={styles.previewNumber}>
                {prepared.accountCount.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.previewLabel}>Aset</Text>
            </View>
            <View style={styles.previewDivider} />
            <View style={styles.previewCol}>
              <Text style={styles.previewNumber}>
                {prepared.categoryCount.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.previewLabel}>Kategori</Text>
            </View>
            <View style={styles.previewDivider} />
            <View style={styles.previewCol}>
              <Text style={styles.previewNumber}>
                {prepared.transactionCount.toLocaleString('id-ID')}
              </Text>
              <Text style={styles.previewLabel}>Transaksi</Text>
            </View>
            {prepared.sourceFormat === 'nalra' ? (
              <>
                <View style={styles.previewDivider} />
                <View style={styles.previewCol}>
                  <Text style={styles.previewNumber}>
                    {prepared.receiptCount.toLocaleString('id-ID')}
                  </Text>
                  <Text style={styles.previewLabel}>Foto Nota</Text>
                </View>
              </>
            ) : null}
          </View>

          <Text style={styles.modePrompt}>Pilih cara memulihkan data:</Text>

          <Pressable
            onPress={() => onSelectMode('merge')}
            style={({ pressed }) => [
              styles.optionCard,
              styles.optionRecommended,
              pressed && styles.optionPressed,
            ]}
          >
            <View style={styles.optionIconBadge}>
              <RefreshCw
                size={20}
                color={theme.brand.tint}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.optionContent}>
              <View style={styles.optionHeader}>
                <Text style={styles.optionTitle}>Gabung & Sinkron</Text>
                <View style={styles.recommendedPill}>
                  <Text style={styles.recommendedText}>Aman</Text>
                </View>
              </View>
              <Text style={styles.optionDesc}>
                Menambahkan catatan baru dari file cadangan tanpa menghapus catatan yang sudah ada di HP ini. Duplikat otomatis dilewati.
              </Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => onSelectMode('replace')}
            style={({ pressed }) => [
              styles.optionCard,
              pressed && styles.optionPressed,
            ]}
          >
            <View style={[styles.optionIconBadge, styles.optionIconWarm]}>
              <Smartphone
                size={20}
                color={theme.brand.accent}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.optionContent}>
              <Text style={styles.optionTitle}>Pindah HP (Ganti Semua Data)</Text>
              <Text style={styles.optionDesc}>
                Mengganti seluruh data di HP ini agar persis sama dengan isi cadangan. Cocok untuk HP baru yang masih kosong.
              </Text>
            </View>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(20, 28, 25, 0.6)',
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: theme.surface.card,
      borderTopLeftRadius: radius.card + 4,
      borderTopRightRadius: radius.card + 4,
      padding: spacing.xl,
      borderTopWidth: 1,
      borderColor: theme.border.default,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    title: {
      ...typography.screenTitle,
      color: theme.text.primary,
    },
    closeBtn: {
      padding: 4,
    },
    subtitle: {
      ...typography.bodyCaption,
      color: theme.text.secondary,
      marginBottom: spacing.md,
    },
    previewBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
      marginBottom: spacing.lg,
    },
    previewCol: {
      flex: 1,
      alignItems: 'center',
    },
    previewDivider: {
      width: 1,
      height: 26,
      backgroundColor: theme.border.default,
    },
    previewNumber: {
      ...typography.amountRow,
      fontSize: 16,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.tint,
    },
    previewLabel: {
      ...typography.bodyCaption,
      fontSize: 11,
      color: theme.text.secondary,
      marginTop: 2,
    },
    modePrompt: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: theme.text.secondary,
      marginBottom: spacing.sm,
    },
    optionCard: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      backgroundColor: theme.surface.background,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.md + 2,
      marginBottom: spacing.sm + 2,
    },
    optionRecommended: {
      borderColor: theme.brand.softBorder,
      backgroundColor: theme.brand.softBg,
    },
    optionPressed: {
      opacity: 0.8,
    },
    optionIconBadge: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: theme.semantic.incomeBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 2,
    },
    optionIconWarm: {
      backgroundColor: theme.brand.accentSoftBg,
    },
    optionContent: {
      flex: 1,
    },
    optionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      marginBottom: 3,
    },
    optionTitle: {
      ...typography.bodyTitle,
      fontWeight: '700',
      color: theme.text.primary,
    },
    recommendedPill: {
      backgroundColor: theme.brand.primary,
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 1,
    },
    recommendedText: {
      fontSize: 10,
      fontWeight: '700',
      color: theme.text.onPrimary,
    },
    optionDesc: {
      ...typography.bodyCaption,
      fontSize: 12,
      lineHeight: 17,
      color: theme.text.secondary,
      marginTop: 2,
    },
  });
