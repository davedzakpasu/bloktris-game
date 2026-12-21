import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { usePalette } from './theme';

type Props = {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** initial sheet height as fraction of screen (default 0.3) */
  initialSnap?: number;
  /** max sheet height as fraction of screen (default 0.75) */
  maxSnap?: number;
  /** pass plain children; sheet wraps them in a ScrollView */
  children?: React.ReactNode;
};

const HEADER_H = 56;

export const BottomSheet: React.FC<Props> = ({
  open,
  onClose,
  title = 'Palette',
  initialSnap = 0.45,
  maxSnap = 0.85,
  children,
}) => {
  const pal = usePalette();
  const H = Dimensions.get('window').height;

  // Clamp snaps
  const minFrac = Math.max(0.2, Math.min(initialSnap, 0.9));
  const maxFrac = Math.max(minFrac, Math.min(maxSnap, 0.95));

  const minH = Math.round(H * minFrac); // 30% default
  const maxH = Math.round(H * maxFrac); // 75% default

  // y = sheet's top edge (translateY target). 0 = top of screen, H = offscreen
  const y = useRef(new Animated.Value(H)).current;

  // Keep a typed mirror of the animated value (no `any` / private APIs)
  const yRef = useRef<number>(H);
  useEffect(() => {
    const sub = y.addListener(({ value }) => {
      yRef.current = value;
    });
    return () => y.removeListener(sub);
  }, [y]);

  const toOpenMid = () =>
    Animated.spring(y, {
      toValue: H - minH,
      bounciness: 6,
      speed: 14,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

  const toClose = (cb?: () => void) =>
    Animated.spring(y, {
      toValue: H,
      bounciness: 0,
      speed: 20,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => cb?.());

  // Open/close on prop change
  useEffect(() => {
    if (open) {
      // lock body scroll on web
      if (Platform.OS === 'web') {
        const body = document?.body;
        if (body) {
          const prev = body.style.overflow;
          body.style.overflow = 'hidden';
          const cleanup = () => {
            body.style.overflow = prev;
          };
          toOpenMid();
          return cleanup;
        }
      }
      toOpenMid();
    } else {
      toClose();
    }
    return;
  }, [open]);

  // Pan only from the header/handle to avoid scroll conflicts
  const dragStartY = useRef(0);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => {
          // small threshold so a gentle pull on the handle engages
          return Math.abs(g.dy) > 3;
        },
        onPanResponderGrant: () => {
          dragStartY.current = yRef.current;
        },
        onPanResponderMove: (_, g) => {
          // translateY we want to set
          const next = Math.min(
            H, // allow dragging down to close
            Math.max(H - maxH, dragStartY.current + g.dy), // clamp to expanded top
          );
          y.setValue(next);
        },
        onPanResponderRelease: (_, g) => {
          const currentY = yRef.current;

          // Quick flick down → close
          if (g.vy > 0.9) {
            toClose(onClose);
            return;
          }

          // If pulled below mid by a good margin → close
          const closeThreshold = H - minH + 60;
          if (currentY > closeThreshold) {
            toClose(onClose);
            return;
          }

          // Otherwise snap to the nearest open stop (mid or max)
          const midY = H - minH;
          const maxY = H - maxH;
          const snapTo =
            Math.abs(currentY - maxY) < Math.abs(currentY - midY) ? maxY : midY;

          Animated.spring(y, {
            toValue: snapTo,
            bounciness: 6,
            speed: 14,
            useNativeDriver: Platform.OS !== 'web',
          }).start();
        },
      }),
    [H, maxH, minH, onClose, y],
  );

  if (!open) return null;

  // Dynamic pieces for styles (kept out of StyleSheet to avoid single-element arrays)
  const sheetDynamic = {
    backgroundColor: pal.card,
    maxHeight: maxH,
    transform: [{ translateY: y }],
  } as const;

  const backdropDynamic = {
    backgroundColor: pal.backdrop,
  } as const;

  const headerDividerDynamic = {
    borderBottomColor: pal.grid,
  } as const;

  const titleColorDynamic = { color: pal.text } as const;

  const closeBtnDynamic = {
    backgroundColor: 'transparent',
  } as const;

  const handleDynamic = {
    backgroundColor: pal.grid,
  } as const;

  return (
    <>
      {/* Backdrop */}
      <Pressable
        accessibilityRole="button"
        onPress={() => toClose(onClose)}
        style={[styles.backdrop, backdropDynamic]}
      />

      {/* Sheet */}
      <Animated.View style={[styles.sheet, sheetDynamic]}>
        {/* Header / Grab area */}
        <View
          style={[styles.header, headerDividerDynamic]}
          {...pan.panHandlers}
        >
          <View style={[styles.handle, handleDynamic]} />
          <View style={styles.headerRow}>
            <Text style={[styles.title, titleColorDynamic]} numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              accessibilityLabel="Close"
              onPress={() => toClose(onClose)}
              style={[styles.closeBtn, closeBtnDynamic]}
            >
              <MaterialIcons name="close" size={30} color="#fff" />
            </Pressable>
          </View>
        </View>

        {/* Body: internal scroll, stays scrollable regardless of snap */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          nestedScrollEnabled
          showsVerticalScrollIndicator={Platform.OS === 'web'}
          style={[styles.scroll, { maxHeight: maxH - HEADER_H }]}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 90,
  },
  closeBtn: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  handle: {
    borderRadius: 2,
    height: 4,
    marginBottom: 8,
    width: 48,
  },
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingTop: 8,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 8,
    paddingHorizontal: 16,
    width: '100%',
  },
  scroll: {
    paddingBottom: 12,
    paddingHorizontal: 8,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  sheet: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    zIndex: 100,
    // web-only perf hint
    ...(Platform.OS === 'web' ? ({ willChange: 'transform' } as const) : null),
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
});
