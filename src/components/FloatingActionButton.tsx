import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Plus } from 'lucide-react-native';
import { colors, layout, radius } from '../theme/tokens';

interface FloatingActionButtonProps {
  onPress: () => void;
  accessibilityLabel?: string;
}

export function FloatingActionButton({
  onPress,
  accessibilityLabel = 'Tambah transaksi baru',
}: FloatingActionButtonProps) {
  return (
    <View pointerEvents="box-none" style={styles.container}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [
          styles.button,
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
    backgroundColor: colors.brand.accent,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#1C2622',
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
