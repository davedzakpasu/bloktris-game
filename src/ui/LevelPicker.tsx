import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { setSetting, useSettings } from '../settings';
import type { BotLevel } from '../types';
import { FONTS } from './fonts';
import { FlameIcon } from './icons/icons';
import { usePalette } from './theme';

export const LEVEL_NAME: Record<BotLevel, string> = {
  easy: 'Easy',
  normal: 'Normal',
  hard: 'Hard',
};
const LEVELS: BotLevel[] = ['easy', 'normal', 'hard'];
const EDGE = 1;
const INSET = 3;

/**
 * How well the bots play in the next match; remembered per device. A pill in
 * three parts, whose violet thumb slides to the chosen one.
 */
export const LevelPicker: React.FC = () => {
  const pal = usePalette();
  const { botLevel } = useSettings();
  const index = LEVELS.indexOf(botLevel);
  const [width, setWidth] = useState(0);
  const part = (width - 2 * (EDGE + INSET)) / LEVELS.length;

  const slide = useRef(new Animated.Value(index)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: index,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [index, slide]);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel="Bots"
      style={styles.row}
    >
      <Text style={[styles.title, { color: pal.quiet }]}>Bots</Text>
      <View
        style={styles.pill}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {/* Views of their own: on Android a background added to a drawn view
            loses its rounded corners. */}
        <View
          style={[
            styles.track,
            { backgroundColor: pal.groove, borderColor: pal.tile },
          ]}
        />
        {width > 0 && (
          <Animated.View
            style={[
              styles.thumb,
              {
                backgroundColor: pal.accentFillSide,
                borderColor: pal.accent,
                transform: [{ translateX: Animated.multiply(slide, part) }],
                width: part,
              },
            ]}
          />
        )}
        {LEVELS.map((level) => {
          const on = level === botLevel;
          return (
            <Pressable
              key={level}
              accessibilityRole="radio"
              accessibilityLabel={`${LEVEL_NAME[level]} bots`}
              accessibilityState={{ checked: on }}
              aria-checked={on}
              onPress={() => setSetting('botLevel', level)}
              style={styles.option}
            >
              {level === 'hard' && (
                <View aria-hidden>
                  <FlameIcon
                    size={16}
                    outer={pal.flame}
                    middle={pal.flameLit}
                    core={pal.flameCore}
                  />
                </View>
              )}
              <Text
                style={[styles.label, { color: on ? pal.btnText : pal.quiet }]}
              >
                {LEVEL_NAME[level]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  label: { fontFamily: FONTS.heading, fontSize: 14 },
  option: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
  },
  // The full 44 px touch height around a slightly lower track.
  pill: {
    flex: 1,
    flexDirection: 'row',
    height: 44,
    paddingHorizontal: EDGE + INSET,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  thumb: {
    borderRadius: 16,
    borderWidth: 1.5,
    bottom: 2 + EDGE + INSET,
    left: EDGE + INSET,
    position: 'absolute',
    top: 2 + EDGE + INSET,
  },
  title: { fontSize: 15 },
  track: {
    borderRadius: 20,
    borderWidth: EDGE,
    bottom: 2,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 2,
  },
});
