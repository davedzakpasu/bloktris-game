import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '../fonts';
import { useLeave } from './DiceStage';
import { LinkButton } from '../LinkButton';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';

export type RollWords = { title: string; line: string; button: string };

/** What the dice say, and the button for what comes next. */
export const RollPanel: React.FC<
  RollWords & {
    wide: boolean;
    /** Little height for it. */
    short?: boolean;
    leaving: boolean;
    onPress?: () => void;
    onCancel?: () => void;
  }
> = ({ title, line, button, wide, short, leaving, onPress, onCancel }) => {
  const pal = usePalette();
  const fade = useLeave(leaving);
  return (
    <Animated.View
      style={[styles.panel, wide && styles.panelWide, { opacity: fade }]}
    >
      <View style={!wide && styles.wordsNarrow}>
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          style={[
            styles.title,
            wide ? styles.titleWide : styles.centred,
            short && styles.titleShort,
            { color: pal.text },
          ]}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.line,
            !wide && styles.centred,
            short && styles.lineShort,
            { color: pal.quiet },
          ]}
        >
          {line}
        </Text>
      </View>
      <View>
        <View style={styles.button}>
          <TileButton
            primary
            label={button}
            disabled={!onPress}
            onPress={() => onPress?.()}
          />
        </View>
        {onCancel && <LinkButton label="Back to menu" onPress={onCancel} />}
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  button: { flexDirection: 'row' },
  centred: { textAlign: 'center' },
  line: { fontSize: 15, lineHeight: 21, marginTop: 2 },
  lineShort: { fontSize: 14, lineHeight: 18, marginTop: 0 },
  panel: { flex: 1, justifyContent: 'space-between' },
  panelWide: { gap: 20, justifyContent: 'center' },
  title: { fontFamily: FONTS.display, fontSize: 24, lineHeight: 30 },
  titleShort: { fontSize: 20, lineHeight: 25 },
  titleWide: { fontSize: 32, lineHeight: 40 },
  wordsNarrow: { flex: 1, justifyContent: 'center' },
});
