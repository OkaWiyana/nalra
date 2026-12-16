import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import {
  canInstallApkDirectly,
  formatFileSizeMB,
  startApkUpdateDownload,
  type ApkDownloadHandle,
  type AppReleaseInfo,
} from '../services/updateService';
import {
  layout,
  radius,
  spacing,
  typography,
  type ThemeColors,
} from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface UpdateModalProps {
  visible: boolean;
  release: AppReleaseInfo | null;
  onDismissLater: (version: string) => void;
  onClose: () => void;
}

type DownloadPhase = 'idle' | 'downloading' | 'ready' | 'error';

export function UpdateModal({
  visible,
  release,
  onDismissLater,
  onClose,
}: UpdateModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [phase, setPhase] = useState<DownloadPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [bytesWritten, setBytesWritten] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const downloadRef = useRef<ApkDownloadHandle | null>(null);

  useEffect(() => {
    if (!visible) {
      downloadRef.current?.cancel();
      downloadRef.current = null;
      setPhase('idle');
      setProgress(0);
      setBytesWritten(0);
      setTotalBytes(0);
      setErrorMsg(null);
    }
  }, [visible]);

  if (!release) {
    return null;
  }

  const supportsDirectApk =
    canInstallApkDirectly() && Boolean(release.apkDownloadUrl);
  const sizeLabel = formatFileSizeMB(
    totalBytes > 0 ? totalBytes : release.apkSizeBytes
  );
  const downloadedLabel = formatFileSizeMB(bytesWritten);

  const metaParts = [`Terpasang v${release.currentVersion}`];
  if (sizeLabel) {
    metaParts.push(sizeLabel);
  }

  const handleStartUpdate = () => {
    if (!supportsDirectApk) {
      void Linking.openURL(release.releaseUrl);
      onClose();
      return;
    }

    setPhase('downloading');
    setProgress(0);
    setBytesWritten(0);
    setErrorMsg(null);

    const handle = startApkUpdateDownload(release, (pct, written, total) => {
      setProgress(pct);
      setBytesWritten(written);
      if (total > 0) {
        setTotalBytes(total);
      }
    });

    downloadRef.current = handle;

    handle.promise
      .then(() => {
        setPhase('ready');
      })
      .catch((error: unknown) => {
        const msg =
          error instanceof Error
            ? error.message
            : 'Gagal mengunduh file pembaruan.';
        if (
          msg.toLowerCase().includes('batal') ||
          msg.toLowerCase().includes('abort')
        ) {
          setPhase('idle');
          return;
        }
        setPhase('error');
        setErrorMsg(msg);
      });
  };

  const handleCancelDownload = () => {
    downloadRef.current?.cancel();
    downloadRef.current = null;
    setPhase('idle');
    setProgress(0);
  };

  const handleLater = () => {
    if (phase === 'downloading') {
      handleCancelDownload();
      return;
    }
    onDismissLater(release.version);
    onClose();
  };

  const progressPct = Math.round(progress * 100);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleLater}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={phase === 'downloading' ? undefined : handleLater}
        />
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={styles.title}>Pembaruan Nalra v{release.version}</Text>
              <Text style={styles.metaText}>{metaParts.join(' · ')}</Text>
            </View>

            {phase !== 'downloading' ? (
              <Pressable
                onPress={handleLater}
                hitSlop={10}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel="Tutup"
              >
                <X
                  size={18}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.divider} />

          <ScrollView
            style={styles.notesScroll}
            showsVerticalScrollIndicator={false}
          >
            {release.releaseNotes.map((line, index) => (
              <View key={index} style={styles.noteRow}>
                <Text style={styles.noteBullet}>·</Text>
                <Text style={styles.noteText}>{line}</Text>
              </View>
            ))}
          </ScrollView>

          {phase === 'downloading' ? (
            <View style={styles.progressSection}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Mengunduh pembaruan</Text>
                <Text style={styles.progressPct}>{progressPct}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.max(4, progressPct)}%` },
                  ]}
                />
              </View>
              <View style={styles.progressFooter}>
                <Text style={styles.progressBytes}>
                  {downloadedLabel ?? '0 MB'}
                  {sizeLabel ? ` / ${sizeLabel}` : ''}
                </Text>
                <Pressable onPress={handleCancelDownload} hitSlop={8}>
                  <Text style={styles.cancelLinkText}>Batalkan</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.footer}>
              {phase === 'error' && errorMsg ? (
                <Text style={styles.errorText}>{errorMsg}</Text>
              ) : null}

              {phase === 'ready' ? (
                <Text style={styles.readyText}>
                  Installer Android dibuka. Ikuti pemasangan untuk memperbarui
                  aplikasi tanpa menghapus data Anda.
                </Text>
              ) : null}

              <Pressable
                onPress={handleStartUpdate}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                <Text style={styles.primaryBtnText}>
                  {phase === 'ready'
                    ? 'Pasang Ulang'
                    : supportsDirectApk
                      ? 'Unduh & Pasang'
                      : 'Unduh via Browser'}
                </Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                <Pressable
                  onPress={handleLater}
                  style={({ pressed }) => [
                    styles.secondaryBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.secondaryBtnText}>Nanti</Text>
                </Pressable>

                {supportsDirectApk ? (
                  <Pressable
                    onPress={() => {
                      void Linking.openURL(release.releaseUrl);
                    }}
                    style={({ pressed }) => [
                      styles.secondaryBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <Text style={styles.linkText}>Lihat di GitHub</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.58)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
    },
    card: {
      width: '100%',
      maxWidth: 360,
      backgroundColor: theme.surface.card,
      borderRadius: radius.card,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    headerText: {
      flex: 1,
    },
    title: {
      ...typography.screenTitle,
      fontSize: 18,
      fontVariant: ['tabular-nums'],
      color: theme.text.primary,
    },
    metaText: {
      ...typography.bodyCaption,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      marginTop: 3,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
    },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: theme.border.default,
      marginVertical: spacing.md,
    },
    notesScroll: {
      maxHeight: 168,
      marginBottom: spacing.lg,
    },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginBottom: 8,
    },
    noteBullet: {
      ...typography.bodyTitle,
      fontSize: 15,
      lineHeight: 20,
      fontWeight: '700',
      color: theme.brand.tint,
    },
    noteText: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      lineHeight: 20,
      color: theme.text.primary,
      flex: 1,
    },
    progressSection: {
      paddingTop: spacing.xs,
    },
    progressHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.xs + 2,
    },
    progressLabel: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.primary,
    },
    progressPct: {
      ...typography.bodyCaption,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.tint,
    },
    progressTrack: {
      height: 6,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      overflow: 'hidden',
      marginBottom: spacing.sm,
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: theme.brand.primary,
    },
    progressFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    progressBytes: {
      ...typography.bodyCaption,
      fontSize: 12,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    cancelLinkText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.semantic.expense,
      paddingVertical: 4,
    },
    footer: {
      gap: spacing.sm,
    },
    errorText: {
      ...typography.bodyCaption,
      color: theme.semantic.expense,
      marginBottom: spacing.xs,
    },
    readyText: {
      ...typography.bodyCaption,
      lineHeight: 18,
      color: theme.semantic.income,
      marginBottom: spacing.xs,
    },
    primaryBtn: {
      minHeight: 46,
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: spacing.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryBtnPressed: {
      backgroundColor: theme.brand.primaryDark,
    },
    primaryBtnText: {
      ...typography.bodyTitle,
      fontSize: 14.5,
      fontWeight: '600',
      color: theme.text.onPrimary,
    },
    secondaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    secondaryBtn: {
      flex: 1,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryBtnText: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    linkText: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    btnPressed: {
      opacity: 0.7,
    },
  });
