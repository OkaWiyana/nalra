import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { colors, layout, radius, spacing, typography } from '../theme/tokens';
import {
  formatMonthYear,
  getCalendarGridDays,
  shiftMonth,
  toDateStr,
} from '../utils/date';

const WEEKDAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'] as const;

interface DatePickerModalProps {
  visible: boolean;
  selectedDateStr: string;
  onSelect: (dateStr: string) => void;
  onClose: () => void;
}

export function DatePickerModal({
  visible,
  selectedDateStr,
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const [displayMonth, setDisplayMonth] = useState(() =>
    selectedDateStr.slice(0, 7)
  );

  useEffect(() => {
    if (visible && selectedDateStr.length >= 7) {
      setDisplayMonth(selectedDateStr.slice(0, 7));
    }
  }, [visible, selectedDateStr]);

  const todayStr = toDateStr(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = toDateStr(yesterdayDate);

  const cells = getCalendarGridDays(displayMonth);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Pilih Tanggal</Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Tutup pemilih tanggal"
            >
              <X
                size={20}
                color={colors.text.secondary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <View style={styles.quickRow}>
            <Pressable
              onPress={() => {
                onSelect(todayStr);
                onClose();
              }}
              style={[
                styles.quickChip,
                selectedDateStr === todayStr && styles.quickChipActive,
              ]}
            >
              <Text
                style={[
                  styles.quickChipText,
                  selectedDateStr === todayStr && styles.quickChipTextActive,
                ]}
              >
                Hari Ini
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                onSelect(yesterdayStr);
                onClose();
              }}
              style={[
                styles.quickChip,
                selectedDateStr === yesterdayStr && styles.quickChipActive,
              ]}
            >
              <Text
                style={[
                  styles.quickChipText,
                  selectedDateStr === yesterdayStr && styles.quickChipTextActive,
                ]}
              >
                Kemarin
              </Text>
            </Pressable>
          </View>

          <View style={styles.monthBar}>
            <Pressable
              onPress={() => setDisplayMonth((m) => shiftMonth(m, -1))}
              style={styles.monthNavButton}
              hitSlop={8}
            >
              <ChevronLeft
                size={20}
                color={colors.text.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
            <Text style={styles.monthTitle}>{formatMonthYear(displayMonth)}</Text>
            <Pressable
              onPress={() => setDisplayMonth((m) => shiftMonth(m, 1))}
              style={styles.monthNavButton}
              hitSlop={8}
            >
              <ChevronRight
                size={20}
                color={colors.text.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_LABELS.map((label) => (
              <View key={label} style={styles.dayCellWrapper}>
                <Text style={styles.weekdayText}>{label}</Text>
              </View>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              const isSelected = cell.dateStr === selectedDateStr;
              const isToday = cell.dateStr === todayStr;

              return (
                <View key={cell.dateStr} style={styles.dayCellWrapper}>
                  <Pressable
                    onPress={() => {
                      onSelect(cell.dateStr);
                      onClose();
                    }}
                    style={[
                      styles.dayCell,
                      isSelected && styles.dayCellSelected,
                      !isSelected && isToday && styles.dayCellToday,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayText,
                        !cell.isCurrentMonth && styles.dayTextMuted,
                        isSelected && styles.dayTextSelected,
                      ]}
                    >
                      {cell.day}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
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
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surface.card,
    borderRadius: radius.card,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerTitle: {
    ...typography.screenTitle,
    fontSize: 18,
    color: colors.text.primary,
  },
  quickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  quickChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.surface.subtle,
  },
  quickChipActive: {
    backgroundColor: colors.brand.primary,
  },
  quickChipText: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  quickChipTextActive: {
    color: colors.text.onPrimary,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  monthNavButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    ...typography.bodyTitle,
    fontWeight: '600',
    color: colors.text.primary,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCellWrapper: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  weekdayText: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  dayCell: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelected: {
    backgroundColor: colors.brand.primary,
  },
  dayCellToday: {
    borderWidth: 1.5,
    borderColor: colors.brand.accent,
  },
  dayText: {
    ...typography.bodyTitle,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text.primary,
  },
  dayTextMuted: {
    color: colors.border.default,
  },
  dayTextSelected: {
    color: colors.text.onPrimary,
    fontWeight: '700',
  },
});
