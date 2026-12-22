import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { usePalette } from '../theme';
import { LOGO_INTRO_MS } from './LogoIntro';

/** It says "one corner at a time", so that part comes one word at a time. */
const PARTS = ['Claim the board,', 'one', 'corner', 'at', 'a', 'time.'];
const PART_MS = 260;
const STAGGER_MS = 90;
/** The first part settles before the words start. */
const BEAT_MS = 220;
/** Starts while the wordmark is still fading in. */
const START_MS = LOGO_INTRO_MS - 120;
const RISE = 8;

type Props = {
  /** 'play' brings it in after the logo; 'wait' keeps its place, unseen. */
  intro: 'play' | 'wait' | 'none';
  /** Smaller, for short windows. */
  small?: boolean;
};

export const Tagline: React.FC<Props> = ({ intro, small = false }) => {
  const pal = usePalette();
  const progress = useRef(
    PARTS.map(() => new Animated.Value(intro === 'none' ? 1 : 0)),
  ).current;

  useEffect(() => {
    if (intro === 'wait') return;
    if (intro === 'none') {
      progress.forEach((p) => p.setValue(1));
      return;
    }
    const anim = Animated.parallel(
      progress.map((p, i) =>
        Animated.timing(p, {
          toValue: 1,
          duration: PART_MS,
          delay: START_MS + (i ? BEAT_MS + i * STAGGER_MS : 0),
          useNativeDriver: Platform.OS !== 'web',
        }),
      ),
    );
    anim.start();
    return () => anim.stop();
  }, [intro, progress]);

  const text = [styles.text, small && styles.small, { color: pal.text }];
  if (intro === 'none') return <Text style={text}>{PARTS.join(' ')}</Text>;

  return (
    // Read out as one sentence.
    <View accessible accessibilityLabel={PARTS.join(' ')} style={styles.row}>
      {PARTS.map((part, i) => (
        <Animated.Text
          key={part}
          style={[
            text,
            {
              opacity: progress[i],
              transform: [
                {
                  translateY: progress[i].interpolate({
                    inputRange: [0, 1],
                    outputRange: [i ? RISE : 0, 0],
                  }),
                },
              ],
            },
          ]}
        >
          {part}
        </Animated.Text>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    columnGap: 4.5, // about a space
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  small: { fontSize: 15 },
  text: { fontSize: 17 },
});
