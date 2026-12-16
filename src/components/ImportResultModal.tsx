import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CheckCircle2, X } from 'lucide-react-native';
import { colors, layout, radius, spacing, typography } from '../theme/tokens';
import type { MmbakImportSummary } from '../types/finance';

interface ImportResultModalProps {
  visible: boolean;
  summary: MmbakImportSummary | null;
  onClose: () => void;
}

export function ImportResultModal({
  visible,
  summary,
  onClose,
}: ImportResultModalProps) {
  if (!summary) {
    return null;
  }

  const statRows = [
    { label: 'Jenis Aset Baru', value: summary.groupsImported },
    { label: 'Aset Baru', value: summary.accountsImported },
    { label: 'Kategori Baru', value: summary.categoriesImported },
    { label: 'Transaksi Diimpor', value: summary.transactionsImported, highlight: true },
    { label: 'Dilewati / Duplikat', value: summary.transactionsSkipped },
  ] as const;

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
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <View style={styles.iconCircle}>
            <CheckCircle2
              size={34}
              color={colors.semantic.income}
              strokeWidth={layout.iconStrokeWidth}
            />
          </View>

          <Text style={styles.title}>Migrasi Backup Selesai</Text>
          <Text style={styles.subtitle}>
            Data dari file backup Realbyte (.mmbak) berhasil diproses ke database lokal Nalra.
          </Text>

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
                      ? { color: colors.semantic.income }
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

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 28, 25, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.default,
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
    backgroundColor: '#E8F3EE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.screenTitle,
    color: colors.text.primary,
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.bodyCaption,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  statsBox: {
    width: '100%',
    backgroundColor: colors.surface.background,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border.default,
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
    borderBottomColor: colors.border.default,
  },
  statLabel: {
    ...typography.bodyTitle,
    fontSize: 14,
    color: colors.text.secondary,
  },
  statValue: {
    ...typography.amountRow,
    color: colors.text.primary,
  },
  doneButton: {
    width: '100%',
    backgroundColor: colors.brand.primary,
    borderRadius: radius.button,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneButtonPressed: {
    backgroundColor: colors.brand.primaryDark,
  },
  doneButtonText: {
    ...typography.bodyTitle,
    fontWeight: '600',
    color: colors.text.onPrimary,
  },
});
