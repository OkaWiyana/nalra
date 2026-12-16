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
import {
  ArrowRight,
  DownloadCloud,
  ExternalLink,
  Sparkles,
  X,
} from 'lucide-react-native';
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
import { NalraLogo } from './NalraLogo';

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

  const updateBadgeLabel =
    release.updateKind === 'major'
      ? 'Pembaruan Besar'
      : release.updateKind === 'minor'
        ? 'Fitur Baru'
        : 'Perbaikan';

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
        if (msg.toLowerCase().includes('batal') || msg.toLowerCase().includes('abort')) {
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
          <View style={styles.topRow}>
            <View style={styles.brandRow}>
              <NalraLogo size={38} />
              <View style={styles.titleBlock}>
                <View style={styles.badgeRow}>
                  <View style={styles.kindBadge}>
                    <Sparkles
                      size={11}
                      color={theme.brand.accent}
                      strokeWidth={2.2}
                    />
                    <Text style={styles.kindBadgeText}>{updateBadgeLabel}</Text>
                  </View>
                  {sizeLabel ? (
                    <Text style={styles.sizeText}>{sizeLabel}</Text>
                  ) : null}
                </View>
                <Text style={styles.title}>Pembaruan Tersedia</Text>
              </View>
            </View>

            {phase !== 'downloading' ? (
              <Pressable
                onPress={handleLater}
                hitSlop={10}
                style={styles.closeBtn}
              >
                <X
                  size={18}
                  color={theme.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            ) : null}
          </View>

          <View style={styles.versionBanner}>
            <View style={styles.versionPill}>
              <Text style={styles.versionOldText}>v{release.currentVersion}</Text>
            </View>
            <ArrowRight
              size={15}
              color={theme.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
            <View style={[styles.versionPill, styles.versionNewPill]}>
              <Text style={styles.versionNewText}>v{release.version}</Text>
            </View>
          </View>

          <View style={styles.notesCard}>
            <Text style={styles.notesHeading}>Apa yang baru:</Text>
            <ScrollView
              style={styles.notesScroll}
              showsVerticalScrollIndicator={false}
            >
              {release.releaseNotes.map((line, index) => (
                <View key={index} style={styles.noteRow}>
                  <View style={styles.noteDot} />
                  <Text style={styles.noteText}>{line}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {phase === 'downloading' ? (
            <View style={styles.progressBox}>
              <View style={styles.progressHeader}>
                <Text style={styles.progressLabel}>Mengunduh APK...</Text>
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
              <Text style={styles.progressBytes}>
                {downloadedLabel ?? '0 MB'}
                {sizeLabel ? ` dari ${sizeLabel}` : ''}
              </Text>
              <Pressable
                onPress={handleCancelDownload}
                style={({ pressed }) => [
                  styles.cancelDownloadBtn,
                  pressed && styles.btnPressed,
                ]}
              >
                <Text style={styles.cancelDownloadText}>Batalkan Unduhan</Text>
              </Pressable>
            </View>
          ) : (
            <>
              {phase === 'error' && errorMsg ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              ) : null}

              {phase === 'ready' ? (
                <View style={styles.readyBox}>
                  <Text style={styles.readyText}>
                    Installer Android dibuka. Ikuti langkah pemasangan—data
                    keuangan Anda tetap aman.
                  </Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleStartUpdate}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && styles.primaryBtnPressed,
                ]}
              >
                {supportsDirectApk ? (
                  <DownloadCloud
                    size={18}
                    color={theme.text.onPrimary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                ) : (
                  <ExternalLink
                    size={18}
                    color={theme.text.onPrimary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                )}
                <Text style={styles.primaryBtnText}>
                  {phase === 'ready'
                    ? 'Pasang Ulang APK'
                    : supportsDirectApk
                      ? 'Unduh & Pasang Sekarang'
                      : 'Unduh via Browser'}
                </Text>
              </Pressable>

              <View style={styles.secondaryRow}>
                <Pressable
                  onPress={handleLater}
                  style={({ pressed }) => [
                    styles.laterBtn,
                    pressed && styles.btnPressed,
                  ]}
                >
                  <Text style={styles.laterBtnText}>Nanti Saja</Text>
                </Pressable>

                {supportsDirectApk ? (
                  <Pressable
                    onPress={() => {
                      void Linking.openURL(release.releaseUrl);
                    }}
                    style={({ pressed }) => [
                      styles.browserLinkBtn,
                      pressed && styles.btnPressed,
                    ]}
                  >
                    <ExternalLink
                      size={14}
                      color={theme.brand.tint}
                      strokeWidth={layout.iconStrokeWidth}
                    />
                    <Text style={styles.browserLinkText}>Halaman Rilis</Text>
                  </Pressable>
                ) : null}
              </View>
            </>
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
      borderRadius: radius.card + 4,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.xl,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
    },
    brandRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      flex: 1,
    },
    titleBlock: {
      flex: 1,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: 3,
    },
    kindBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.brand.accentSoftBg,
      borderWidth: 1,
      borderColor: theme.brand.accentSoftBorder,
      borderRadius: radius.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    kindBadgeText: {
      fontSize: 10.5,
      fontWeight: '700',
      color: theme.brand.accent,
    },
    sizeText: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    title: {
      ...typography.screenTitle,
      fontSize: 18,
      color: theme.text.primary,
    },
    closeBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    versionBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      paddingVertical: spacing.sm + 2,
      marginBottom: spacing.md,
    },
    versionPill: {
      paddingHorizontal: spacing.md,
      paddingVertical: 3,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
    },
    versionNewPill: {
      backgroundColor: theme.brand.softBg,
      borderWidth: 1,
      borderColor: theme.brand.softBorder,
    },
    versionOldText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
    },
    versionNewText: {
      ...typography.bodyCaption,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      color: theme.brand.tint,
    },
    notesCard: {
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.md,
      marginBottom: spacing.lg,
    },
    notesHeading: {
      ...typography.bodyCaption,
      fontWeight: '700',
      color: theme.text.primary,
      marginBottom: spacing.xs + 2,
    },
    notesScroll: {
      maxHeight: 150,
    },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
      marginBottom: 6,
    },
    noteDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: theme.brand.tint,
      marginTop: 6,
    },
    noteText: {
      ...typography.bodyCaption,
      fontSize: 12.5,
      lineHeight: 18,
      color: theme.text.secondary,
      flex: 1,
    },
    progressBox: {
      backgroundColor: theme.surface.background,
      borderRadius: radius.input,
      borderWidth: 1,
      borderColor: theme.border.default,
      padding: spacing.md,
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
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: theme.surface.subtle,
      overflow: 'hidden',
      marginBottom: spacing.xs + 2,
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: theme.brand.primary,
    },
    progressBytes: {
      ...typography.bodyCaption,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
      color: theme.text.secondary,
      textAlign: 'center',
      marginBottom: spacing.md,
    },
    cancelDownloadBtn: {
      paddingVertical: spacing.sm,
      borderRadius: radius.button,
      borderWidth: 1,
      borderColor: theme.border.default,
      alignItems: 'center',
    },
    cancelDownloadText: {
      ...typography.bodyCaption,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    errorBox: {
      backgroundColor: theme.semantic.expenseBg,
      borderWidth: 1,
      borderColor: theme.semantic.expenseBorder,
      borderRadius: radius.input,
      padding: spacing.sm + 2,
      marginBottom: spacing.md,
    },
    errorText: {
      ...typography.bodyCaption,
      color: theme.semantic.expense,
      textAlign: 'center',
    },
    readyBox: {
      backgroundColor: theme.semantic.incomeBg,
      borderRadius: radius.input,
      padding: spacing.sm + 2,
      marginBottom: spacing.md,
    },
    readyText: {
      ...typography.bodyCaption,
      color: theme.semantic.income,
      textAlign: 'center',
    },
    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      backgroundColor: theme.brand.primary,
      borderRadius: radius.button,
      paddingVertical: spacing.md + 2,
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
      justifyContent: 'center',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    laterBtn: {
      flex: 1,
      paddingVertical: spacing.sm + 2,
      borderRadius: radius.button,
      alignItems: 'center',
    },
    laterBtnText: {
      ...typography.bodyCaption,
      fontSize: 13.5,
      fontWeight: '600',
      color: theme.text.secondary,
    },
    browserLinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingVertical: spacing.sm + 2,
      paddingHorizontal: spacing.md,
    },
    browserLinkText: {
      ...typography.bodyCaption,
      fontSize: 13,
      fontWeight: '600',
      color: theme.brand.tint,
    },
    btnPressed: {
      opacity: 0.75,
    },
  });
