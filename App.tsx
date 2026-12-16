import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NalraLogo } from './src/components/NalraLogo';
import { SplashIntro } from './src/components/SplashIntro';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useFinanceStore } from './src/store/useFinanceStore';
import { colors, radius, spacing, typography } from './src/theme/tokens';

const NalraNavigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.brand.primary,
    background: colors.surface.background,
    card: colors.surface.card,
    text: colors.text.primary,
    border: colors.border.default,
    notification: colors.brand.accent,
  },
};

export default function App() {
  const isInitialized = useFinanceStore((s) => s.isInitialized);
  const error = useFinanceStore((s) => s.error);
  const initialize = useFinanceStore((s) => s.initialize);
  const resetAllData = useFinanceStore((s) => s.resetAllData);

  const [isSplashDone, setIsSplashDone] = useState(false);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  const handleEmergencyReset = () => {
    Alert.alert(
      'Reset Database Lokal?',
      'Gunakan opsi ini hanya jika struktur database lama rusak dan gagal dimuat.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Reset & Muat Ulang',
          style: 'destructive',
          onPress: () => {
            void resetAllData().catch(() => undefined);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.root}>
        {isInitialized ? (
          <NavigationContainer theme={NalraNavigationTheme}>
            <RootNavigator />
          </NavigationContainer>
        ) : error ? (
          <View style={styles.errorContainer}>
            <NalraLogo size={64} withBackground={false} />
            <View style={styles.errorCard}>
              <Text style={styles.errorTitle}>Gagal Memuat Database</Text>
              <Text style={styles.errorMessage} selectable>
                {error}
              </Text>
              <Pressable
                onPress={() => void initialize()}
                style={styles.retryButton}
              >
                <Text style={styles.retryButtonText}>Coba Lagi</Text>
              </Pressable>
              <Pressable
                onPress={handleEmergencyReset}
                style={styles.resetButton}
              >
                <Text style={styles.resetButtonText}>Reset & Muat Ulang</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {!isSplashDone && !error ? (
          <SplashIntro
            isReady={isInitialized}
            onFinish={() => setIsSplashDone(true)}
          />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.brand.primary,
  },
  errorContainer: {
    flex: 1,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  errorCard: {
    backgroundColor: colors.surface.card,
    borderRadius: radius.card,
    padding: spacing.xl,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  errorTitle: {
    ...typography.screenTitle,
    color: colors.text.primary,
    marginBottom: spacing.xs,
  },
  errorMessage: {
    ...typography.bodyCaption,
    color: colors.text.secondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  retryButton: {
    backgroundColor: colors.brand.primary,
    borderRadius: radius.button,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  retryButtonText: {
    ...typography.bodyTitle,
    color: colors.text.onPrimary,
  },
  resetButton: {
    marginTop: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  resetButtonText: {
    ...typography.bodyCaption,
    color: colors.semantic.expense,
    fontWeight: '600',
  },
});
