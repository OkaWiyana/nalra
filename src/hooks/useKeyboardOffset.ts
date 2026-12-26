import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, type LayoutChangeEvent, type View } from 'react-native';

/**
 * Menghitung padding bawah yang tepat saat keyboard Android terbuka
 * berdasarkan selisih aktual posisi bawah container (`y + height`) dengan
 * posisi atas keyboard (`endCoordinates.screenY`).
 *
 * - Pada Android `adjustResize` klasik: container sudah menyusut sehingga overlap = 0 (tanpa celah kosong).
 * - Pada Android edge-to-edge / Modal translucent: overlap = tinggi area yang tertutup keyboard.
 * - Aman dipanggil bersamaan dengan `autoFocus` sejak frame pertama.
 */
export function useKeyboardOffset(enabled: boolean): {
  keyboardOffset: number;
  containerHeight: number;
  containerRef: React.RefObject<React.ComponentRef<typeof View> | null>;
  onContainerLayout: (event: LayoutChangeEvent) => void;
} {
  const containerRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const [containerHeight, setContainerHeight] = useState(0);
  const keyboardScreenYRef = useRef<number | null>(null);
  const keyboardHeightRef = useRef(0);

  const recomputeOffset = useCallback(() => {
    if (Platform.OS !== 'android' || !enabled) {
      setKeyboardOffset(0);
      return;
    }

    const kbScreenY = keyboardScreenYRef.current;
    const kbHeight = keyboardHeightRef.current;
    if (kbScreenY === null || kbHeight <= 0) {
      setKeyboardOffset(0);
      return;
    }

    const node = containerRef.current;
    if (!node || typeof node.measureInWindow !== 'function') {
      setKeyboardOffset(0);
      return;
    }

    node.measureInWindow((_x, y, _w, h) => {
      if (h <= 0) {
        setKeyboardOffset(0);
        return;
      }
      setContainerHeight(h);
      const containerBottom = y + h;
      const overlap = Math.round(containerBottom - kbScreenY);
      // Clamp aman agar tidak pernah melebihi tinggi keyboard atau bernilai negatif
      const safeOverlap = Math.max(0, Math.min(overlap, Math.round(kbHeight)));
      setKeyboardOffset(safeOverlap);
    });
  }, [enabled]);

  const onContainerLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const h = event.nativeEvent.layout.height;
      if (h > 0) {
        setContainerHeight(h);
      }
      if (keyboardHeightRef.current > 0) {
        // Beri 1 tick agar native window resize selesai sebelum mengukur overlap
        requestAnimationFrame(() => recomputeOffset());
      }
    },
    [recomputeOffset]
  );

  useEffect(() => {
    if (!enabled || Platform.OS !== 'android') {
      keyboardScreenYRef.current = null;
      keyboardHeightRef.current = 0;
      setKeyboardOffset(0);
      return;
    }

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      const screenY = event.endCoordinates?.screenY;
      const height = event.endCoordinates?.height ?? 0;
      keyboardScreenYRef.current = typeof screenY === 'number' ? screenY : null;
      keyboardHeightRef.current = height;
      // Ukur setelah frame resize window (jika Android memakai adjustResize)
      requestAnimationFrame(() => recomputeOffset());
    });

    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      keyboardScreenYRef.current = null;
      keyboardHeightRef.current = 0;
      setKeyboardOffset(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [enabled, recomputeOffset]);

  return { keyboardOffset, containerHeight, containerRef, onContainerLayout };
}
