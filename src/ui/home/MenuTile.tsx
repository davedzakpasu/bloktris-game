import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { hapticPlace } from '../../haptics';
import { useFocusRing } from '../../helpers/useFocusRing';
import { shadow } from '../../helpers/shadow';
import { FONTS } from '../fonts';
import { usePalette } from '../theme';

/** How far the face stands above the table, and stays up when pressed. */
const DEPTH = 8;
const PRESSED = 2;

type Props = {
  label: string;
  /** A second line under the label. */
  detail?: string;
  icon: React.ReactNode;
  /** Something to notice, at the end of the tile. */
  mark?: React.ReactNode;
  onPress: () => void;
  primary?: boolean;
  /** Lower, for short windows. */
  dense?: boolean;
};

/** A menu entry as a thick tile lying on the table: it presses down. */
export const MenuTile: React.FC<Props> = ({
  label,
  detail,
  icon,
  mark,
  onPress,
  primary = false,
  dense = false,
}) => {
  const pal = usePalette();
  const { ring, props } = useFocusRing();
  const down = useRef(new Animated.Value(0)).current;
  const press = (toValue: number) =>
    Animated.timing(down, {
      toValue,
      duration: toValue ? 60 : 140,
      useNativeDriver: Platform.OS !== 'web',
    }).start();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        hapticPlace();
        onPress();
      }}
      onPressIn={() => press(DEPTH - PRESSED)}
      onPressOut={() => press(0)}
      style={[
        styles.tile,
        ring && [styles.focusRing, { outlineColor: pal.accentText }],
      ]}
      {...props}
    >
      {(state) => {
        // react-native-web adds `hovered` to the press state.
        const { hovered } = state as typeof state & { hovered?: boolean };
        return (
          <>
            <View
              style={[
                styles.side,
                shadow(12),
                {
                  backgroundColor: primary ? pal.accentFillSide : pal.tileSide,
                },
              ]}
            />
            <Animated.View
              style={[
                styles.face,
                dense && styles.faceDense,
                {
                  backgroundColor: primary ? pal.accentFill : pal.tile,
                  borderColor: hovered
                    ? pal.accentText
                    : primary
                      ? pal.accentFill
                      : pal.tile,
                  transform: [{ translateY: down }],
                },
              ]}
            >
              <View
                style={[
                  styles.shine,
                  {
                    backgroundColor: primary ? pal.accentFillLit : pal.tileLit,
                  },
                ]}
              />
              <View aria-hidden style={styles.icon}>
                {icon}
              </View>
              <View style={styles.words}>
                <Text style={[styles.label, { color: pal.btnText }]}>
                  {label}
                </Text>
                {!!detail && (
                  <Text style={[styles.detail, { color: pal.btnText }]}>
                    {detail}
                  </Text>
                )}
              </View>
              {mark}
            </Animated.View>
          </>
        );
      }}
    </Pressable>
  );
};

const RADIUS = 10;
const styles = StyleSheet.create({
  detail: {
    fontSize: 14,
    lineHeight: 19,
  },
  face: {
    alignItems: 'center',
    borderRadius: RADIUS,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 16,
    minHeight: 64,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  faceDense: {
    gap: 6,
    minHeight: 46,
    paddingVertical: 2,
  },
  focusRing: {
    outlineOffset: 4,
    outlineStyle: 'solid',
    outlineWidth: 3,
  },
  icon: {
    alignItems: 'center',
    width: 40,
  },
  label: {
    fontFamily: FONTS.heading,
    fontSize: 17,
    lineHeight: 23,
  },
  shine: {
    borderRadius: 1,
    height: 2,
    left: RADIUS - 4,
    position: 'absolute',
    right: RADIUS - 4,
    top: 0,
  },
  side: {
    borderRadius: RADIUS,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: DEPTH,
  },
  tile: {
    alignSelf: 'stretch',
    borderRadius: RADIUS,
    paddingBottom: DEPTH,
  },
  words: { flex: 1 },
});
