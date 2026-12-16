import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);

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

const ARCH_DRAW_PATH =
  'M 28.85 69.5 ' +
  'L 28.85 50.5 ' +
  'C 28.85 40.5 37.0 37.95 46.0 37.95 ' +
  'C 55.2 37.95 62.0 40.8 66.4 49.0 ' +
  'C 69.8 55.3 71.2 62.5 71.2 69.5';

const ARROW_PATH =
  'M 82.2 23.4 ' +
  'L 64.2 29.9 ' +
  'L 72.0 33.6 ' +
  'L 75.2 41.5 ' +
  'Z';

const DRAW_PATH_LENGTH = 96;

interface SplashIntroProps {
  isReady: boolean;
  onFinish: () => void;
}

export function SplashIntro({ isReady, onFinish }: SplashIntroProps) {
  const drawProgress = useRef(new Animated.Value(0)).current;
  const fillProgress = useRef(new Animated.Value(0)).current;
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
      duration: 280,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        onFinish();
      }
    });
  };

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(drawProgress, {
          toValue: 1,
          duration: 540,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.sequence([
          Animated.delay(300),
          Animated.timing(arrowProgress, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.back(1.3)),
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.delay(400),
          Animated.timing(fillProgress, {
            toValue: 1,
            duration: 220,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
        ]),
        Animated.sequence([
          Animated.delay(460),
          Animated.timing(wordmarkProgress, {
            toValue: 1,
            duration: 340,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.delay(140),
    ]).start(() => {
      introDoneRef.current = true;
      triggerExitIfReady();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isReady) {
      triggerExitIfReady();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  const strokeDashoffset = drawProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [DRAW_PATH_LENGTH, 0],
  });

  const drawStrokeOpacity = fillProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });

  const solidFillOpacity = fillProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const arrowTranslateX = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 0],
  });
  const arrowTranslateY = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });
  const arrowScale = arrowProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });

  const wordmarkTranslateY = wordmarkProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [10, 0],
  });

  const containerOpacity = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0],
  });
  const containerScale = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.04],
  });

  return (
    <Animated.View
      pointerEvents="auto"
      style={[
        styles.overlay,
        {
          opacity: containerOpacity,
          transform: [{ scale: containerScale }],
        },
      ]}
    >
      <View style={styles.logoStage}>
        <Svg width={96} height={96} viewBox="18 20 68 56">
          <AnimatedPath
            d={ARCH_DRAW_PATH}
            fill="none"
            stroke={colors.surface.background}
            strokeWidth={12.4}
            strokeLinecap="round"
            strokeDasharray={[DRAW_PATH_LENGTH, DRAW_PATH_LENGTH]}
            strokeDashoffset={strokeDashoffset}
            strokeOpacity={drawStrokeOpacity}
          />
          <AnimatedPath
            d={ARCH_SOLID_PATH}
            fill={colors.surface.background}
            fillOpacity={solidFillOpacity}
          />
        </Svg>

        <Animated.View
          style={[
            styles.arrowLayer,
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
          <Svg width={96} height={96} viewBox="18 20 68 56">
            <Path
              d={ARROW_PATH}
              fill={colors.brand.accent}
              stroke={colors.brand.accent}
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkContainer: {
    marginTop: spacing.md,
    alignItems: 'center',
  },
  wordmark: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: 5,
    color: colors.surface.background,
  },
  tagline: {
    marginTop: spacing.xs + 2,
    fontSize: 12,
    fontWeight: '500',
    letterSpacing: 0.6,
    color: 'rgba(248, 245, 238, 0.78)',
  },
});
