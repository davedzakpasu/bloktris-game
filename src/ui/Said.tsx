import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FONTS } from './fonts';
import { usePalette } from './theme';

/** What an icon has to say for a moment, just above it (its parent). */
export const Said: React.FC<{ words: string | null }> = ({ words }) => {
  const pal = usePalette();
  return (
    <View accessibilityLiveRegion="polite" style={styles.said}>
      {!!words && (
        <Text
          style={[
            styles.words,
            { backgroundColor: pal.btnText, color: pal.boardBg },
          ]}
        >
          {words}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  said: {
    alignItems: 'center',
    bottom: '100%',
    left: -40,
    marginBottom: -4,
    pointerEvents: 'none',
    position: 'absolute',
    right: -40,
  },
  words: {
    borderRadius: 8,
    fontFamily: FONTS.heading,
    fontSize: 13,
    lineHeight: 18,
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
