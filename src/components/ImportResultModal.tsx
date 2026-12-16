import React, { useMemo } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle2, X } from 'lucide-react-native';
import { layout, radius, spacing, typography, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { MmbakImportSummary, NalraRestoreSummary } from '../types/finance';

interface ImportResultModalProps {
  visible: boolean;
  summary: MmbakImportSummary | null;
  nalraSummary?: NalraRestoreSummary | null;
  onClose: () => void;
}

export function ImportResultModal({
  visible,
  summary,
  nalraSummary = null,
  onClose,
}: ImportResultModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const active = nalraSummary ?? summary;
  if (!active) {
    return null;
  }

  const isNalraRestore = nalraSummary !== null;

  const title = isNalraRestore
    ? nalraSummary.mode === 'replace'
      ? 'Pemulihan Penuh Selesai'
      : 'Gabung & Sinkron Selesai'
    : 'Migrasi Backup Selesai';

  const subtitle = isNalraRestore
    ? nalraSummary.mode === 'replace'
      ? `Seluruh data berhasil dipulihkan dari file cadangan Nalra (.${nalraSummary.sourceFormat}).`
      : `Data baru dari cadangan Nalra (.${nalraSummary.sourceFormat}) berhasil digabungkan tanpa duplikasi.`
    : 'Data dari file backup Realbyte (.mmbak) berhasil diproses ke database lokal Nalra.';

  const statRows: Array<{ label: string; value: number; highlight?: boolean }> =
    isNalraRestore
      ? [
          { label: 'Jenis Aset', value: nalraSummary.groupsImported },
          { label: 'Aset', value: nalraSummary.accountsImported },
          { label: 'Kategori', value: nalraSummary.categoriesImported },
          {
            label: 'Transaksi Dipulihkan',
            value: nalraSummary.transactionsImported,
            highlight: true,
          },
          ...(nalraSummary.mode === 'merge'
            ? [
                {
                  label: 'Dilewati / Sudah Ada',
                  value: nalraSummary.transactionsSkipped,
                },
              ]
            : []),
          ...(nalraSummary.sourceFormat === 'nalra'
            ? [
                {
                  label: 'Foto Nota Dipulihkan',
                  value: nalraSummary.receiptsRestored,
                },
              ]
            : []),
        ]
      : [
          { label: 'Jenis Aset Baru', value: summary!.groupsImported },
          { label: 'Aset Baru', value: summary!.accountsImported },
          { label: 'Kategori Baru', value: summary!.categoriesImported },
          {
            label: 'Transaksi Diimpor',
            value: summary!.transactionsImported,
            highlight: true,
          },
          { label: 'Dilewati / Duplikat', value: summary!.transactionsSkipped },
        ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <Pressable
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Tutup ringkasan impor"
          >
            <X
              size={20}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <View style={styles.iconCircle}>
            <CheckCircle2
              size={34}
              color={theme.semantic.income}
              strokeWidth={layout.iconStrokeWidth}
            />
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>

          <View style={styles.statsBox}>
            {statRows.map((row, index) => (
              <View
                key={row.label}
                style={[
                  styles.statRow,
                  index < statRows.length - 1 && styles.statRowBorder,
                ]}
              >
                <Text style={styles.statLabel}>{row.label}</Text>
                <Text
                  style={[
                    styles.statValue,
                    'highlight' in row && row.highlight
                      ? { color: theme.semantic.income }
                      : null,
                  ]}
                >
                  {row.value.toLocaleString('id-ID')}
                </Text>
              </View>
            ))}
          </View>

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [
              styles.doneButton,
              pressed && styles.doneButtonPressed,
            ]}
          >
            <Text style={styles.doneButtonText}>Selesai</Text>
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
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    card: {
      width: '100%',
      maxWidth: 380,
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      padding: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
    },
    closeBtn: {
      position: 'absolute',
      top: spacing.md,
      right: spacing.md,
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconCircle: {
      width: 64,
      height: 64,
      borderRadius: 32,
      backgroundColor: theme.semantic.incomeBg,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    title: {
      ...typography.screenTitle,
      color: theme.text.primary,
      marginBottom: spacing.xs,
      textAlign: 'center',
    },
    subtitle: {
      ...typography.bodyCaption,
      fontSize: 13,
      lineHeight: 19,
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: spacing.lg,
    },
    statsBox: {
      width: '100%',
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.xl,
    },
    statRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm + 2,
    },
    statRowBorder: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: theme.border.default,
    },
    statLabel: {
      ...typography.bodyTitle,
      fontSize: 14,
      color: theme.text.secondary,
    },
    statValue: {
      ...typography.amountRow,
      color: theme.text.primary,
    },
    doneButton: {
      width: '100%',
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: spacing.md + 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneButtonPressed: {
      backgroundColor: theme.brand.primaryDark,
    },
    doneButtonText: {
      ...typography.bodyTitle,
      fontWeight: '600',
      color: theme.text.onPrimary,
    },
  });
