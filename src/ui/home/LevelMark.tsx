import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';
import type { BotLevel } from '../../types';
import { FONTS } from '../fonts';
import { FlameIcon } from '../icons/icons';
import { usePalette } from '../theme';

/**
 * How the bots of the saved match play, at the end of the Resume tile. Hard
 * ones burn: a small flame as a reminder of what is waiting.
 */
export const LevelMark: React.FC<{ level: BotLevel; still: boolean }> = ({
  level,
  still,
}) => {
  const words = useStrings();
  const pal = usePalette();
  const hard = level === 'hard';
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!hard || still) return;
    const to = (toValue: number, duration: number) =>
      Animated.timing(t, {
        toValue,
        duration,
        useNativeDriver: Platform.OS !== 'web',
      });
    const flicker = Animated.loop(
      Animated.sequence([
        to(1, 260),
        to(0.3, 190),
        to(0.8, 230),
        to(-0.2, 300),
        to(0, 160),
      ]),
    );
    flicker.start();
    return () => flicker.stop();
  }, [hard, still, t]);

  return (
    <View style={styles.mark}>
      {hard && (
        <Animated.View
          aria-hidden
          style={[
            styles.flame,
            {
              transform: [
                {
                  scaleY: t.interpolate({
                    inputRange: [-1, 1],
                    outputRange: [0.92, 1.12],
                  }),
                },
                {
                  rotate: t.interpolate({
                    inputRange: [-1, 1],
                    outputRange: ['-4deg', '4deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <FlameIcon
            size={34}
            outer={pal.flame}
            middle={pal.flameLit}
            core={pal.flameCore}
          />
        </Animated.View>
      )}
      <Text style={[styles.label, { color: pal.btnText }]}>
        {words.levelBots(level)}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  flame: { transformOrigin: 'bottom' },
  label: { fontFamily: FONTS.heading, fontSize: 12, lineHeight: 15 },
  mark: { alignItems: 'center' },
});
