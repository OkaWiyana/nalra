import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type DimensionValue,
} from 'react-native';
import { radius, spacing, type ThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import { useKeyboardOffset } from '../hooks/useKeyboardOffset';

interface BottomSheetModalProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxHeight?: DimensionValue;
  keyboardAvoiding?: boolean;
  backdropOpacity?: number;
  overlayContent?: React.ReactNode;
}

export function BottomSheetModal({
  visible,
  onClose,
  children,
  maxHeight = '88%',
  keyboardAvoiding = false,
  backdropOpacity = 0.54,
  overlayContent,
}: BottomSheetModalProps) {
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { height: windowHeight } = useWindowDimensions();
  const slideDistance = Math.min(Math.max(Math.round(windowHeight * 0.55), 320), 560);
  const { keyboardOffset, containerHeight, containerRef, onContainerLayout } =
    useKeyboardOffset(keyboardAvoiding && visible);

  const [rendered, setRendered] = useState(visible);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;

  const backdropProgress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const translateY = useRef(
    new Animated.Value(visible ? 0 : slideDistance)
  ).current;

  useEffect(() => {
    if (visible) {
      setRendered(true);
      backdropProgress.stopAnimation();
      translateY.stopAnimation();
      backdropProgress.setValue(0);
      translateY.setValue(slideDistance);

      Animated.parallel([
        Animated.timing(backdropProgress, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    if (!rendered) {
      return;
    }

    backdropProgress.stopAnimation();
    translateY.stopAnimation();

    Animated.parallel([
      Animated.timing(backdropProgress, {
        toValue: 0,
        duration: 170,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: slideDistance,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished && !visibleRef.current) {
        setRendered(false);
      }
    });
  }, [visible, rendered, slideDistance, backdropProgress, translateY]);

  if (!rendered) {
    return null;
  }

  const animatedBackdropOpacity = backdropProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, backdropOpacity],
  });

  const effectiveMaxHeight: DimensionValue =
    keyboardAvoiding && keyboardOffset > 0
      ? Math.max(220, (containerHeight || windowHeight) - keyboardOffset - 36)
      : maxHeight;

  const sheetBody = (
    <>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
      <Animated.View
        style={[
          styles.sheet,
          { maxHeight: effectiveMaxHeight, transform: [{ translateY }] },
        ]}
      >
        {children}
      </Animated.View>
    </>
  );

  return (
    <Modal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        ref={containerRef}
        collapsable={false}
        style={styles.root}
        onLayout={onContainerLayout}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            styles.backdrop,
            { opacity: animatedBackdropOpacity },
          ]}
        />

        {keyboardAvoiding ? (
          Platform.OS === 'ios' ? (
            <KeyboardAvoidingView
              behavior="padding"
              style={styles.container}
            >
              {sheetBody}
            </KeyboardAvoidingView>
          ) : (
            <View
              style={[
                styles.container,
                keyboardOffset > 0 && { paddingBottom: keyboardOffset },
              ]}
            >
              {sheetBody}
            </View>
          )
        ) : (
          <View style={styles.container}>{sheetBody}</View>
        )}

        {overlayContent}
      </View>
    </Modal>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    root: {
      flex: 1,
    },
    backdrop: {
      backgroundColor: '#000000',
    },
    container: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    sheet: {
      backgroundColor: theme.surface.card,
      borderTopLeftRadius: radius.card + 4,
      borderTopRightRadius: radius.card + 4,
      padding: spacing.xl,
      borderTopWidth: 1,
      borderColor: theme.border.default,
    },
  });
