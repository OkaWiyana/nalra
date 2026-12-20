import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  type LayoutChangeEvent,
} from 'react-native';

/**
 * Menghitung padding bawah yang tepat saat keyboard Android terbuka.
 * Membandingkan tinggi container sebelum & sesudah keyboard muncul agar
 * TIDAK terjadi double-padding di perangkat dengan adjustResize klasik,
 * dan tetap mengangkat form di Android edge-to-edge / translucent Modal.
 */
export function useKeyboardOffset(enabled: boolean): {
  keyboardOffset: number;
  containerHeight: number;
  onContainerLayout: (event: LayoutChangeEvent) => void;
} {
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const baseHeightRef = useRef(0);
  const keyboardHeightRef = useRef(0);

  const onContainerLayout = useCallback((event: LayoutChangeEvent) => {
    const h = event.nativeEvent.layout.height;
    setContainerHeight(h);
    if (keyboardHeightRef.current === 0 && h > 0) {
      baseHeightRef.current = h;
    }
  }, []);

  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
      return;
    }

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const h = event.endCoordinates?.height ?? 0;
      keyboardHeightRef.current = h;
      setKeyboardHeight(h);
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardHeightRef.current = 0;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [enabled]);

  let keyboardOffset = 0;
  if (enabled && Platform.OS === 'android' && keyboardHeight > 0) {
    const baseHeight = baseHeightRef.current;
    if (baseHeight > 0 && containerHeight > 0) {
      const alreadyShrank = Math.max(0, baseHeight - containerHeight);
      keyboardOffset = Math.max(0, keyboardHeight - alreadyShrank);
    } else {
      keyboardOffset = keyboardHeight;
    }
  }

  return { keyboardOffset, containerHeight, onContainerLayout };
}
