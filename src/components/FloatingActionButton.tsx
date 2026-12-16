import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { layout, radius } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

interface FloatingActionButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
}

export function FloatingActionButton({
  onPress,
  accessibilityLabel = 'Tambah transaksi baru',
}: FloatingActionButtonProps) {
  const theme = useTheme();

  return (
    <View pointerEvents="box-none" style={styles.container}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: theme.brand.accent,
            shadowColor: theme.isDark ? '#000000' : '#1C2622',
          },
          pressed ? styles.buttonPressed : null,
        ]}
      >
        <Plus size={26} color="#FFFFFF" strokeWidth={2.4} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    zIndex: 20,
  },
  button: {
    width: layout.fabSize,
    height: layout.fabSize,
    borderRadius: radius.fab,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 6,
  },
  buttonPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.92,
  },
});
