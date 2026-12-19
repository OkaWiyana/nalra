import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NalraDialogModal } from './src/components/NalraDialogModal';
import { NalraLogo } from './src/components/NalraLogo';
import { SplashIntro } from './src/components/SplashIntro';
import { UpdateModal } from './src/components/UpdateModal';
import { setDismissedUpdateVersion } from './src/database/queries';
import { RootNavigator } from './src/navigation/RootNavigator';
import {
  configureNotifications,
  syncDailyReminder,
} from './src/services/reminderService';
import {
  checkForStartupUpdate,
  type AppReleaseInfo,
} from './src/services/updateService';
import { showNalraDialog } from './src/store/useDialogStore';
import { useFinanceStore } from './src/store/useFinanceStore';
import { radius, spacing, typography } from './src/theme/tokens';
import { useTheme } from './src/theme/useTheme';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
configureNotifications();

export default function App() {
  const isInitialized = useFinanceStore((s) => s.isInitialized);
  const error = useFinanceStore((s) => s.error);
  const initialize = useFinanceStore((s) => s.initialize);
  const resetAllData = useFinanceStore((s) => s.resetAllData);
  const theme = useTheme();
  const hasHiddenNativeSplash = useRef(false);

  const handleRootLayout = useCallback(() => {
    if (hasHiddenNativeSplash.current) {
      return;
    }
    hasHiddenNativeSplash.current = true;
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  const navigationTheme = useMemo(() => {
    const base = theme.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: theme.isDark,
      colors: {
        ...base.colors,
        primary: theme.brand.tint,
        background: theme.surface.background,
        card: theme.surface.card,
        text: theme.text.primary,
        border: theme.border.default,
        notification: theme.brand.accent,
      },
    };
  }, [theme]);

  const [isSplashDone, setIsSplashDone] = useState(false);
  const [canMountNav, setCanMountNav] = useState(false);
  const [startupRelease, setStartupRelease] = useState<AppReleaseInfo | null>(
    null
  );
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (!isInitialized || error) {
      return;
    }

    void syncDailyReminder();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncDailyReminder();
      }
    });

    return () => {
      sub.remove();
    };
  }, [isInitialized, error]);

  useEffect(() => {
    if (!isInitialized || !isSplashDone || error) {
      return;
    }

    let active = true;
    void checkForStartupUpdate().then((release) => {
      if (active && release) {
        setStartupRelease(release);
        setIsUpdateModalOpen(true);
      }
    });

    return () => {
      active = false;
    };
  }, [isInitialized, isSplashDone, error]);

  const handleEmergencyReset = () => {
    showNalraDialog({
      title: 'Reset Database Lokal?',
      message:
        'Gunakan opsi ini hanya jika struktur database lama rusak dan gagal dimuat.',
      tone: 'danger',
      buttons: [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Reset & Muat Ulang',
          style: 'destructive',
          onPress: () => {
            void resetAllData().catch(() => undefined);
          },
        },
      ],
    });
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View
        onLayout={handleRootLayout}
        style={[styles.root, { backgroundColor: theme.surface.header }]}
      >
        {isInitialized && canMountNav ? (
          <NavigationContainer theme={navigationTheme}>
            <RootNavigator />
          </NavigationContainer>
        ) : error ? (
          <View
            style={[
              styles.errorContainer,
              { backgroundColor: theme.surface.header },
            ]}
          >
            <NalraLogo size={64} withBackground={false} />
            <View
              style={[
                styles.errorCard,
                {
                  backgroundColor: theme.surface.card,
                  borderColor: theme.border.default,
                  borderWidth: 1,
                },
              ]}
            >
              <Text style={[styles.errorTitle, { color: theme.text.primary }]}>
                Gagal Memuat Database
              </Text>
              <Text
                style={[styles.errorMessage, { color: theme.text.secondary }]}
                selectable
              >
                {error}
              </Text>
              <Pressable
                onPress={() => void initialize()}
                style={[
                  styles.retryButton,
                  { backgroundColor: theme.brand.primary },
                ]}
              >
                <Text
                  style={[
                    styles.retryButtonText,
                    { color: theme.text.onPrimary },
                  ]}
                >
                  Coba Lagi
                </Text>
              </Pressable>
              <Pressable
                onPress={handleEmergencyReset}
                style={styles.resetButton}
              >
                <Text
                  style={[
                    styles.resetButtonText,
                    { color: theme.semantic.expense },
                  ]}
                >
                  Reset & Muat Ulang
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {!isSplashDone && !error ? (
          <SplashIntro
            isReady={isInitialized}
            onReadyToMount={() => setCanMountNav(true)}
            onFinish={() => setIsSplashDone(true)}
          />
        ) : null}

        <UpdateModal
          visible={isUpdateModalOpen}
          release={startupRelease}
          onDismissLater={(version) => {
            void setDismissedUpdateVersion(version).catch(() => undefined);
          }}
          onClose={() => setIsUpdateModalOpen(false)}
        />

        <NalraDialogModal />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  errorCard: {
    borderRadius: radius.card,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  errorTitle: {
    ...typography.screenTitle,
    marginBottom: spacing.xs,
  },
  errorMessage: {
    ...typography.bodyCaption,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  retryButton: {
    borderRadius: radius.button,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  retryButtonText: {
    ...typography.bodyTitle,
  },
  resetButton: {
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  resetButtonText: {
    ...typography.bodyCaption,
    fontWeight: '600',
  },
});
