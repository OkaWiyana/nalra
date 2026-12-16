import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../theme/tokens';

const ARCH_SOLID_PATH =
  'M 22.5 69.8 ' +
  'C 22.5 71.5 23.2 71.8 24.5 71.8 ' +
  'L 33.2 71.8 ' +
  'C 34.6 71.8 35.2 71.2 35.2 69.8 ' +
  'L 35.2 50.0 ' +
  'C 35.2 43.2 41.0 42.5 46.0 42.5 ' +
  'C 52.5 42.5 57.5 45.5 61.0 55.0 ' +
  'C 63.3 61.5 64.6 66.5 64.6 69.8 ' +
  'C 64.6 71.2 65.3 71.8 66.6 71.8 ' +
  'L 75.8 71.8 ' +
  'C 77.3 71.8 77.8 71.2 77.8 69.5 ' +
  'C 77.2 62.5 74.5 52.0 69.5 43.5 ' +
  'C 64.0 35.0 55.5 33.4 46.0 33.4 ' +
  'C 34.0 33.4 22.5 38.0 22.5 51.0 ' +
  'Z';

const ARROW_PATH =
  'M 82.2 23.4 ' +
  'L 64.2 29.9 ' +
  'L 72.0 33.6 ' +
  'L 75.2 41.5 ' +
  'Z';

interface SplashIntroProps {
  isReady: boolean;
  onReadyToMount?: () => void;
  onFinish: () => void;
}

export function SplashIntro({
  isReady,
  onReadyToMount,
  onFinish,
}: SplashIntroProps) {
  const leftProgress = useRef(new Animated.Value(0)).current;
  const rightProgress = useRef(new Animated.Value(0)).current;
  const solidProgress = useRef(new Animated.Value(0)).current;
  const arrowProgress = useRef(new Animated.Value(0)).current;
  const wordmarkProgress = useRef(new Animated.Value(0)).current;
  const exitProgress = useRef(new Animated.Value(0)).current;

  const introDoneRef = useRef(false);
  const readyRef = useRef(isReady);
  const exitingRef = useRef(false);
  readyRef.current = isReady;

  const triggerExitIfReady = () => {
    if (!introDoneRef.current || !readyRef.current || exitingRef.current) {
      return;
    }
    exitingRef.current = true;
    Animated.timing(exitProgress, {
      toValue: 1,
      duration: 340,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        onFinish();
      }
    });
  };

  useEffect(() => {
    const smoothOut = Easing.out(Easing.cubic);

    let holdTimer: ReturnType<typeof setTimeout> | null = null;

    Animated.sequence([
      Animated.delay(100),
      Animated.parallel([
        // 1. Kaki kiri huruf n tumbuh dari bawah ke puncak lengkungan
        Animated.timing(leftProgress, {
          toValue: 1,
          duration: 360,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        // 2. Lengkungan atas & kaki kanan mengalir turun
        Animated.sequence([
          Animated.delay(240),
          Animated.timing(rightProgress, {
            toValue: 1,
            duration: 360,
            easing: smoothOut,
            useNativeDriver: true,
          }),
        ]),
        // 3. Lapisi bentuk solid utuh agar sambungan mulus tanpa garis halus
        Animated.sequence([
          Animated.delay(500),
          Animated.timing(solidProgress, {
            toValue: 1,
            duration: 120,
            easing: Easing.linear,
            useNativeDriver: true,
          }),
        ]),
        // 4. Panah kompas meluncur ke kanan atas
        Animated.sequence([
          Animated.delay(420),
          Animated.timing(arrowProgress, {
            toValue: 1,
            duration: 440,
            easing: smoothOut,
            useNativeDriver: true,
          }),
        ]),
        // 5. Teks nalra & tagline muncul
        Animated.sequence([
          Animated.delay(640),
          Animated.timing(wordmarkProgress, {
            toValue: 1,
            duration: 380,
            easing: smoothOut,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start(({ finished }) => {
      if (!finished) {
        return;
      }
      // Mount navigasi utama saat logo sudah diam agar animasi 100% mulus
      onReadyToMount?.();
      holdTimer = setTimeout(() => {
        introDoneRef.current = true;
        triggerExitIfReady();
      }, 360);
    });

    return () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
      }
    };
  }, []);

  useEffect(() => {
    if (isReady) {
      triggerExitIfReady();
    }
  }, [isReady]);

  const leftMaskY = leftProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [70, 28],
  });
  const leftInnerY = leftProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-70, -28],
  });

  const rightMaskY = rightProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-66, -24],
  });
  const rightInnerY = rightProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [66, 24],
  });

  const arrowTranslateX = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-12, 0],
  });
  const arrowTranslateY = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [12, 0],
  });
  const arrowScale = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  const wordmarkTranslateY = wordmarkProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  const overlayOpacity = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const overlayScale = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.03],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.overlay,
        {
          opacity: overlayOpacity,
          transform: [{ scale: overlayScale }],
        },
      ]}
    >
      <View style={styles.logoStage}>
        {/* Bagian kiri huruf n (tumbuh dari bawah ke atas) */}
        <View style={styles.leftCropSlot}>
          <Animated.View
            style={[
              styles.maskWindow,
              { transform: [{ translateY: leftMaskY }] },
            ]}
          >
            <Animated.View
              style={[
                styles.leftSvgShift,
                { transform: [{ translateY: leftInnerY }] },
              ]}
            >
              <Svg width={96} height={96} viewBox="0 0 100 100">
                <Path d={ARCH_SOLID_PATH} fill={colors.surface.background} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>

        {/* Bagian kanan huruf n (mengalir dari atas ke bawah) */}
        <View style={styles.rightCropSlot}>
          <Animated.View
            style={[
              styles.maskWindow,
              { transform: [{ translateY: rightMaskY }] },
            ]}
          >
            <Animated.View
              style={[
                styles.rightSvgShift,
                { transform: [{ translateY: rightInnerY }] },
              ]}
            >
              <Svg width={96} height={96} viewBox="0 0 100 100">
                <Path d={ARCH_SOLID_PATH} fill={colors.surface.background} />
              </Svg>
            </Animated.View>
          </Animated.View>
        </View>

        {/* Bentuk solid utuh untuk menutup celah piksel setelah gambar selesai */}
        <Animated.View
          style={[styles.svgLayer, { opacity: solidProgress }]}
          renderToHardwareTextureAndroid
        >
          <Svg width={96} height={96} viewBox="0 0 100 100">
            <Path d={ARCH_SOLID_PATH} fill={colors.surface.background} />
          </Svg>
        </Animated.View>

        {/* Panah kompas oranye */}
        <Animated.View
          style={[
            styles.svgLayer,
            {
              opacity: arrowProgress,
              transform: [
                { translateX: arrowTranslateX },
                { translateY: arrowTranslateY },
                { scale: arrowScale },
              ],
            },
          ]}
        >
          <Svg width={96} height={96} viewBox="0 0 100 100">
            <Path d={ARROW_PATH} fill={colors.brand.accent} />
          </Svg>
        </Animated.View>
      </View>

      <Animated.View
        style={[
          styles.wordmarkContainer,
          {
            opacity: wordmarkProgress,
            transform: [{ translateY: wordmarkTranslateY }],
          },
        ]}
      >
        <Text style={styles.wordmark}>nalra</Text>
        <Text style={styles.tagline}>Uang punya arah.</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.brand.primary,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  logoStage: {
    width: 96,
    height: 96,
  },
  leftCropSlot: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 44,
    height: 96,
    overflow: 'hidden',
  },
  rightCropSlot: {
    position: 'absolute',
    top: 0,
    left: 44,
    width: 52,
    height: 96,
    overflow: 'hidden',
  },
  maskWindow: {
    width: '100%',
    height: 96,
    overflow: 'hidden',
  },
  leftSvgShift: {
    width: 96,
    height: 96,
  },
  rightSvgShift: {
    width: 96,
    height: 96,
    marginLeft: -44,
  },
  svgLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkContainer: {
    marginTop: -12,
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 5,
    color: colors.surface.background,
  },
  tagline: {
    marginTop: spacing.xs,
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: 'rgba(248, 245, 238, 0.78)',
  },
});
