import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import {
  ChevronRight,
  Compass,
  Database,
  FileSpreadsheet,
  FileUp,
  HardDriveDownload,
  ShieldCheck,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native';
import appConfig from '../../app.json';
import { ImportResultModal } from '../components/ImportResultModal';
import { NalraLogo } from '../components/NalraLogo';
import {
  exportDatabaseBackup,
  exportTransactionsCsv,
} from '../database/backupService';
import { importMmbakFile } from '../database/mmbakImporter';
import type { RootStackParamList } from '../navigation/types';
import { useFinanceStore } from '../store/useFinanceStore';
import { colors, layout, radius, spacing, typography } from '../theme/tokens';
import type { MmbakImportSummary } from '../types/finance';

type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

const APP_VERSION = appConfig.expo?.version ?? '1.0.0';

export function SettingsScreen() {
  const navigation = useNavigation<NavigationProp>();
  const accounts = useFinanceStore((s) => s.accounts);
  const categories = useFinanceStore((s) => s.categories);
  const refreshAll = useFinanceStore((s) => s.refreshAll);
  const resetAllData = useFinanceStore((s) => s.resetAllData);

  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [importSummary, setImportSummary] = useState<MmbakImportSummary | null>(
    null
  );
  const [isResultOpen, setIsResultOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);

  const isBusy = busyMessage !== null;

  const handleImportMmbak = async () => {
    if (isBusy) {
      return;
    }

    try {
      const pickerResult = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: Platform.OS === 'ios',
        multiple: false,
      });

      if (pickerResult.canceled || pickerResult.assets.length === 0) {
        return;
      }

      const selectedAsset = pickerResult.assets[0];
      setBusyMessage('Membaca dan memigrasi data dari file .mmbak...');

      const summary = await importMmbakFile(selectedAsset.uri);
      await refreshAll();

      setImportSummary(summary);
      setIsResultOpen(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengimpor file backup Realbyte (.mmbak).';
      Alert.alert('Impor Gagal', message);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportDb = async () => {
    if (isBusy) {
      return;
    }

    setBusyMessage('Menyiapkan cadangan database (.db)...');
    try {
      await exportDatabaseBackup();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengekspor cadangan database.';
      Alert.alert('Ekspor Gagal', message);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleExportCsv = async () => {
    if (isBusy) {
      return;
    }

    setBusyMessage('Menyusun laporan transaksi (.csv)...');
    try {
      await exportTransactionsCsv();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Gagal mengekspor laporan CSV.';
      Alert.alert('Ekspor Gagal', message);
    } finally {
      setBusyMessage(null);
    }
  };

  const executeReset = async () => {
    setBusyMessage('Menghapus seluruh data dan menyiapkan ulang aplikasi...');
    try {
      await resetAllData();
      Alert.alert(
        'Reset Selesai',
        'Seluruh data transaksi dan akun telah dihapus. Grup akun & kategori dasar telah disiapkan ulang.'
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal mereset database lokal.';
      Alert.alert('Reset Gagal', message);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleResetData = () => {
    if (isBusy) {
      return;
    }

    Alert.alert(
      'Reset Semua Data?',
      'Seluruh catatan transaksi, akun/dompet, anggaran, dan hasil impor akan dihapus permanen dari perangkat ini.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Lanjutkan',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Konfirmasi Terakhir',
              'Tindakan ini tidak dapat dibatalkan. Pastikan Anda telah mengekspor cadangan (.db atau .csv) jika masih diperlukan. Hapus seluruh data sekarang?',
              [
                { text: 'Batal', style: 'cancel' },
                {
                  text: 'Ya, Hapus Semua',
                  style: 'destructive',
                  onPress: () => {
                    void executeReset();
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerBrandRow}>
          <NalraLogo size={28} withBackground={false} />
          <View>
            <Text style={styles.headerTitle}>Pengaturan</Text>
            <Text style={styles.headerSubtitle}>
              Cadangan mandiri, migrasi & manajemen data lokal
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.sectionTitle}>Kustomisasi</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => navigation.navigate('Categories')}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <Tag
                size={20}
                color={colors.brand.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Kelola Kategori & Ikon</Text>
              <Text style={styles.actionSubtitle}>
                Tambah, ubah nama, hapus kategori pengeluaran/pemasukan, dan pilih ikon yang Anda sukai.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Cadangan & Ekspor</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => void handleExportDb()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowBorder,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <HardDriveDownload
                size={20}
                color={colors.brand.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Simpan Cadangan Data (.db)</Text>
              <Text style={styles.actionSubtitle}>
                Salin file nalra.db untuk disimpan ke Google Drive atau penyimpanan HP Anda.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>

          <Pressable
            onPress={() => void handleExportCsv()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FileSpreadsheet
                size={20}
                color={colors.semantic.income}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Ekspor ke Excel / CSV</Text>
              <Text style={styles.actionSubtitle}>
                Unduh seluruh riwayat transaksi dalam format tabel yang siap dibuka di Excel atau Google Sheets.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Migrasi Data</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => void handleImportMmbak()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.iconBadge}>
              <FileUp
                size={20}
                color={colors.brand.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>
                Impor dari Money Manager (.mmbak)
              </Text>
              <Text style={styles.actionSubtitle}>
                Pindahkan aset, kategori, dan riwayat transaksi dari Realbyte Money Manager tanpa duplikasi.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Data Lokal</Text>
        <View style={styles.card}>
          <View style={[styles.infoRow, styles.rowBorder]}>
            <View style={styles.iconBadgeSubtle}>
              <Database
                size={18}
                color={colors.brand.primary}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Penyimpanan Offline (nalra.db)</Text>
              <Text style={styles.infoValue}>
                <Text style={styles.tabularCount}>{accounts.length}</Text> aset aktif •{' '}
                <Text style={styles.tabularCount}>{categories.length}</Text> kategori
              </Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.iconBadgeSubtle}>
              <ShieldCheck
                size={18}
                color={colors.semantic.income}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Privasi & Tanpa Iklan</Text>
              <Text style={styles.infoValue}>
                Seluruh catatan keuangan tersimpan 100% di perangkat Anda tanpa server eksternal.
              </Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Tentang Aplikasi</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => setIsAboutOpen(true)}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.actionRowPressed,
            ]}
          >
            <View style={styles.aboutLogoWrap}>
              <NalraLogo size={40} />
            </View>
            <View style={styles.actionContent}>
              <View style={styles.aboutTitleRow}>
                <Text style={styles.actionTitle}>nalra</Text>
                <View style={styles.versionBadge}>
                  <Text style={styles.versionBadgeText}>v{APP_VERSION}</Text>
                </View>
              </View>
              <Text style={styles.aboutTagline}>
                Nalar di setiap arah uang.
              </Text>
              <Text style={styles.actionSubtitle}>
                Jurnal keuangan pribadi yang tenang, bebas iklan, dan tersimpan aman di perangkat Anda.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.text.secondary}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Hapus Data</Text>
        <View style={styles.card}>
          <Pressable
            onPress={handleResetData}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.actionRow,
              pressed && styles.dangerRowPressed,
            ]}
          >
            <View style={styles.iconBadgeDanger}>
              <Trash2
                size={20}
                color={colors.semantic.expense}
                strokeWidth={layout.iconStrokeWidth}
              />
            </View>
            <View style={styles.actionContent}>
              <Text style={[styles.actionTitle, { color: colors.semantic.expense }]}>
                Reset Semua Data
              </Text>
              <Text style={styles.actionSubtitle}>
                Hapus seluruh transaksi dan aset untuk memulai ulang atau menguji ulang impor .mmbak.
              </Text>
            </View>
            <ChevronRight
              size={18}
              color={colors.semantic.expense}
              strokeWidth={layout.iconStrokeWidth}
            />
          </Pressable>
        </View>

        <Text style={styles.footerVersion}>
          nalra v{APP_VERSION} • Sadar arah setiap rupiah
        </Text>
      </ScrollView>

      <Modal visible={isBusy} transparent animationType="fade">
        <View style={styles.loadingBackdrop}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
            <Text style={styles.loadingTitle}>Memproses Data...</Text>
            <Text style={styles.loadingSubtitle}>{busyMessage}</Text>
          </View>
        </View>
      </Modal>

      <ImportResultModal
        visible={isResultOpen}
        summary={importSummary}
        onClose={() => setIsResultOpen(false)}
      />

      <Modal
        visible={isAboutOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAboutOpen(false)}
      >
        <View style={styles.aboutBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setIsAboutOpen(false)}
          />
          <View style={styles.aboutSheet}>
            <View style={styles.aboutSheetHeader}>
              <View style={styles.aboutSheetBrand}>
                <NalraLogo size={44} />
                <View>
                  <View style={styles.aboutTitleRow}>
                    <Text style={styles.aboutSheetName}>nalra</Text>
                    <View style={styles.versionBadge}>
                      <Text style={styles.versionBadgeText}>
                        Versi {APP_VERSION}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.aboutSheetTagline}>
                    Nalar di setiap arah uang.
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setIsAboutOpen(false)}
                hitSlop={10}
                style={styles.aboutCloseBtn}
              >
                <X
                  size={20}
                  color={colors.text.secondary}
                  strokeWidth={layout.iconStrokeWidth}
                />
              </Pressable>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.aboutScrollContent}
            >
              <View style={styles.aboutBlock}>
                <View style={styles.aboutBlockHeader}>
                  <Compass
                    size={16}
                    color={colors.brand.primary}
                    strokeWidth={layout.iconStrokeWidth}
                  />
                  <Text style={styles.aboutBlockTitle}>
                    Kenapa Nalra Hadir
                  </Text>
                </View>
                <Text style={styles.aboutBlockBody}>
                  Nalra berasal dari kata Nalar dan Arah. Hadir sebagai ruang tenang untuk berhenti sejenak—bukan sekadar mencatat uang yang sudah habis, melainkan melatih kebiasaan mengarahkan setiap rupiah secara sadar.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>
                  Tenang & Mudah Dipahami
                </Text>
                <Text style={styles.aboutBlockBody}>
                  Dirancang seperti buku catatan jurnal yang rapi dan lapang. Tanpa iklan, tanpa istilah akuntansi yang rumit, dan tetap ringkas saat mencatat kebutuhan sehari-hari.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>
                  Privasi & Kendali Penuh
                </Text>
                <Text style={styles.aboutBlockBody}>
                  Seluruh catatan keuangan, daftar aset, hingga foto nota tersimpan langsung di perangkat Anda tanpa akun wajib maupun server luar—dan bebas dicadangkan kapan saja.
                </Text>
              </View>

              <View style={styles.aboutBlock}>
                <Text style={styles.aboutBlockTitle}>Makna Simbol Nalra</Text>
                <Text style={styles.aboutBlockBody}>
                  Monogram huruf n dengan jarum kompas yang mengarah ke kanan atas melambangkan langkah keuangan yang jernih, terukur, dan punya tujuan.
                </Text>
              </View>

              <View style={styles.aboutQuoteCard}>
                <Text style={styles.aboutQuoteText}>
                  &ldquo;Nalar di setiap arah uang. Sadar arah setiap rupiah.&rdquo;
                </Text>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.brand.primary,
  },
  header: {
    backgroundColor: colors.brand.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  headerBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headerTitle: {
    ...typography.screenTitle,
    color: colors.text.onPrimary,
  },
  headerSubtitle: {
    ...typography.bodyCaption,
    color: 'rgba(248, 245, 238, 0.75)',
    marginTop: 2,
  },
  body: {
    flex: 1,
    backgroundColor: colors.surface.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing['2xl'],
  },
  sectionTitle: {
    ...typography.sectionHeader,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: 2,
  },
  card: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border.default,
    overflow: 'hidden',
    marginBottom: spacing.lg,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border.default,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
  },
  actionRowPressed: {
    backgroundColor: colors.surface.subtle,
  },
  dangerRowPressed: {
    backgroundColor: '#F9ECEA',
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EDF2EF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  iconBadgeDanger: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F9ECEA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  actionContent: {
    flex: 1,
    marginRight: spacing.sm,
  },
  actionTitle: {
    ...typography.bodyTitle,
    fontWeight: '600',
    color: colors.text.primary,
  },
  actionSubtitle: {
    ...typography.bodyCaption,
    color: colors.text.secondary,
    marginTop: 3,
    lineHeight: 17,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
  },
  iconBadgeSubtle: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface.subtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    ...typography.bodyTitle,
    color: colors.text.primary,
  },
  infoValue: {
    ...typography.bodyCaption,
    color: colors.text.secondary,
    marginTop: 2,
    lineHeight: 17,
  },
  tabularCount: {
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
  },
  aboutLogoWrap: {
    marginRight: spacing.md,
  },
  aboutTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  versionBadge: {
    backgroundColor: '#EDF2EF',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  versionBadgeText: {
    ...typography.bodyCaption,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    color: colors.brand.primary,
  },
  aboutTagline: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.brand.accent,
    marginTop: 2,
  },
  footerVersion: {
    ...typography.bodyCaption,
    fontVariant: ['tabular-nums'],
    color: colors.text.secondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  aboutBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 28, 25, 0.52)',
    justifyContent: 'flex-end',
  },
  aboutSheet: {
    maxHeight: '82%',
    backgroundColor: colors.surface.card,
    borderTopLeftRadius: radius.card + 4,
    borderTopRightRadius: radius.card + 4,
    padding: spacing.xl,
    borderTopWidth: 1,
    borderColor: colors.border.default,
  },
  aboutSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  aboutSheetBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  aboutSheetName: {
    ...typography.screenTitle,
    fontSize: 20,
    color: colors.text.primary,
    letterSpacing: 0.4,
  },
  aboutSheetTagline: {
    ...typography.bodyCaption,
    fontWeight: '600',
    color: colors.brand.accent,
    marginTop: 2,
  },
  aboutCloseBtn: {
    padding: 4,
  },
  aboutScrollContent: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  aboutBlock: {
    backgroundColor: colors.surface.background,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: spacing.md + 2,
  },
  aboutBlockHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginBottom: 4,
  },
  aboutBlockTitle: {
    ...typography.bodyTitle,
    fontSize: 14,
    fontWeight: '700',
    color: colors.brand.primary,
    marginBottom: 4,
  },
  aboutBlockBody: {
    ...typography.bodyCaption,
    fontSize: 13,
    lineHeight: 19,
    color: colors.text.primary,
  },
  aboutQuoteCard: {
    backgroundColor: '#EDF2EF',
    borderRadius: radius.input,
    padding: spacing.md,
    alignItems: 'center',
  },
  aboutQuoteText: {
    ...typography.bodyTitle,
    fontSize: 13,
    fontWeight: '600',
    color: colors.brand.primary,
    textAlign: 'center',
  },
  loadingBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 28, 25, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  loadingCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: colors.surface.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  loadingTitle: {
    ...typography.screenTitle,
    fontSize: 17,
    color: colors.text.primary,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  loadingSubtitle: {
    ...typography.bodyCaption,
    color: colors.text.secondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
