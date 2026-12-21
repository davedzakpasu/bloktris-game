import { MaterialIcons } from '@expo/vector-icons';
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
import { shadow } from '../helpers/shadow';
import { usePalette } from './theme';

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
        <Text style={[styles.logoText, { color: pal.text }]}>BlokTris</Text>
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
          <MaterialIcons name="info-outline" size={20} color="#fff" />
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
    flex: 1,
  },
  logoText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  rightSection: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 12,
  },
});
