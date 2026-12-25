import React, { useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusRing } from '../helpers/useFocusRing';
import { FONTS } from './fonts';
import { usePalette } from './theme';

const DEPTH = 6;
const RADIUS = 9;

/** A button as a small thick tile, like the home menu's: it presses down. */
export const TileButton: React.FC<{
  label: string;
  /** Only the icon shows, on a square tile; the label is for screen readers. */
  square?: boolean;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  icon?: (color: string) => React.ReactNode;
  /** Share of the row's width. */
  grow?: number;
}> = ({
  label,
  square = false,
  onPress,
  primary = false,
  disabled = false,
  icon,
  grow = 1,
}) => {
  const pal = usePalette();
  const { ring, props } = useFocusRing();
  const down = useRef(new Animated.Value(0)).current;
  const press = (toValue: number) =>
    Animated.timing(down, {
      toValue,
      duration: toValue ? 50 : 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  const color = disabled ? pal.tileOffText : pal.btnText;
  const face = disabled ? pal.tileOff : primary ? pal.accentFill : pal.tile;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => press(DEPTH - 1)}
      onPressOut={() => press(0)}
      style={[
        styles.button,
        square ? styles.square : { flexGrow: grow },
        ring && [styles.focus, { outlineColor: pal.accentText }],
      ]}
      {...props}
    >
      <View
        style={[
          styles.side,
          {
            backgroundColor:
              primary && !disabled ? pal.accentFillSide : pal.tileSide,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.face,
          { backgroundColor: face, transform: [{ translateY: down }] },
        ]}
      >
        {!disabled && (
          <View
            style={[
              styles.shine,
              { backgroundColor: primary ? pal.accentFillLit : pal.tileLit },
            ]}
          />
        )}
        {!!icon && <View aria-hidden>{icon(color)}</View>}
        {!square && (
          <Text numberOfLines={1} style={[styles.label, { color }]}>
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    borderRadius: RADIUS,
    flexBasis: 0,
    paddingBottom: DEPTH,
  },
  face: {
    alignItems: 'center',
    borderRadius: RADIUS,
    flexDirection: 'row',
    // Little, so that "Rotate" fits beside its icon on a 360 px phone.
    gap: 6,
    justifyContent: 'center',
    minHeight: 46,
    paddingHorizontal: 4,
  },
  focus: { outlineOffset: 3, outlineStyle: 'solid', outlineWidth: 3 },
  label: { flexShrink: 1, fontFamily: FONTS.heading, fontSize: 16 },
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
  square: { flexBasis: 'auto', width: 52 },
});
