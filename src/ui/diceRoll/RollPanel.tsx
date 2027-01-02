import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';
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
    /** Someone else's turn to act: the button only keeps its room. */
    waiting?: boolean;
    onPress?: () => void;
    onCancel?: () => void;
    cancelLabel?: string;
  }
> = ({
  title,
  line,
  button,
  wide,
  short,
  leaving,
  waiting = false,
  onPress,
  onCancel,
  cancelLabel,
}) => {
  const pal = usePalette();
  const t = useStrings();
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
        <View
          aria-hidden={waiting}
          importantForAccessibility={waiting ? 'no-hide-descendants' : 'auto'}
          style={[styles.button, waiting && styles.waiting]}
        >
          <TileButton
            primary
            label={button}
            disabled={!onPress}
            onPress={() => onPress?.()}
          />
        </View>
        {onCancel && (
          <LinkButton
            label={cancelLabel ?? t.dice.backToMenu}
            onPress={onCancel}
          />
        )}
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
  waiting: { opacity: 0 },
  wordsNarrow: { flex: 1, justifyContent: 'center' },
});
