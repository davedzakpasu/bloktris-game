import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import { shadow } from '../helpers/shadow';
import { PURE_WHITE } from './colors';
import { FONTS } from './fonts';
import { InfoIcon } from './icons/icons';
import { usePalette } from './theme';

/**
 * A small mark for the top bar: four blocks in the player colours, each in
 * its own starting corner (blue top-left, yellow top-right, red
 * bottom-right, green bottom-left), echoing the logo.
 */
const BrandMark: React.FC = () => {
  const pal = usePalette();
  const s = 10; // block size
  const g = 2; // gap
  const blocks: [number, number, number][] = [
    [0, 0, 0],
    [1, 1, 0],
    [2, 1, 1],
    [3, 0, 1],
  ];
  return (
    <Svg width={s * 2 + g} height={s * 2 + g} style={styles.mark}>
      {blocks.map(([id, x, y]) => (
        <Rect
          key={id}
          x={x * (s + g)}
          y={y * (s + g)}
          width={s}
          height={s}
          rx={2}
          fill={pal.player[id].fill}
        />
      ))}
    </Svg>
  );
};

export const TOPBAR_H = 48;

interface TopBarProps {
  botThinking?: boolean;
  onHelpPress?: () => void;
  onHomePress?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  botThinking,
  onHelpPress,
  onHomePress,
}) => {
  const pal = usePalette();
  const insets = useSafeAreaInsets();

  const fade = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        duration: 180,
        toValue: botThinking ? 1 : 0,
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.spring(lift, {
        bounciness: 6,
        speed: 16,
        toValue: botThinking ? 1 : 0,
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]).start();
  }, [botThinking, fade, lift]);

  const transY = lift.interpolate({
    inputRange: [0, 1],
    outputRange: [-4, 0],
  });

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: pal.card,
          borderBottomColor: pal.grid,
          top: insets.top,
          ...shadow(8),
        },
      ]}
      accessibilityRole="header"
    >
      {/* Left: Home / Logo */}
      <Pressable
        accessibilityLabel="Home"
        accessibilityRole="button"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={onHomePress}
        style={styles.leftSection}
      >
        <BrandMark />
        <Text
          accessibilityLabel="Bloktris"
          style={[styles.logoText, { color: pal.text }]}
        >
          BLOKTRIS
        </Text>
      </Pressable>

      {/* Right: bot thinking pill + help */}
      <View style={styles.rightSection}>
        <Animated.View
          style={{ opacity: fade, transform: [{ translateY: transY }] }}
        >
          <View
            style={[
              styles.botThinkingContainer,
              { backgroundColor: pal.card, borderColor: pal.grid },
            ]}
          >
            <View
              style={[styles.botThinkingDot, { backgroundColor: pal.accent }]}
            />
            <Text style={[styles.botThinkingText, { color: pal.text }]}>
              Bot is thinking…
            </Text>
          </View>
        </Animated.View>

        <Pressable
          accessibilityLabel="Help"
          accessibilityRole="button"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={onHelpPress}
          style={[styles.helpButton, { backgroundColor: pal.accent }]}
        >
          <InfoIcon size={20} color={PURE_WHITE} />
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  botThinkingContainer: {
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  botThinkingDot: {
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  botThinkingText: {
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.9,
  },
  container: {
    alignItems: 'center',
    borderBottomWidth: 1,
    borderRadius: 30,
    flexDirection: 'row',
    height: TOPBAR_H,
    justifyContent: 'space-between',
    left: 0,
    margin: 8,
    paddingHorizontal: 16,
    pointerEvents: 'box-none',
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 50,
  },
  helpButton: {
    alignItems: 'center',
    borderRadius: 18,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  leftSection: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  logoText: {
    fontFamily: FONTS.display,
    fontSize: 18,
    letterSpacing: 0.5,
  },
  // Never squeezed by the right-hand pill on narrow screens.
  mark: { flexShrink: 0 },
  rightSection: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
});
