import React, { useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useStrings } from '../../i18n';
import { cleanName, MAX_NAME } from '../../names';
import { setSetting, useSettings } from '../../settings';
import { FONTS } from '../fonts';
import { InfoModal } from '../InfoModal';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';

const SEATS = [0, 1, 2, 3];

/**
 * Who plays on this device, asked before their dice roll. Names are optional
 * and remembered for the next match. The X goes back without starting.
 */
export const PlayersModal: React.FC<{
  open: boolean;
  /** Starting would replace a saved match. */
  replaces: boolean;
  onClose: () => void;
  onStart: (names: string[]) => void;
}> = ({ open, replaces, onClose, onStart }) => {
  const pal = usePalette();
  const strings = useStrings();
  const t = strings.players;
  const { playerNames } = useSettings();
  /** What has been typed; until then, the names from last time. */
  const [typed, setTyped] = useState<string[] | null>(null);
  const names = typed ?? playerNames;
  const [focused, setFocused] = useState<number | null>(null);
  const inputs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  const start = () => {
    const kept = SEATS.map((seat) => cleanName(names[seat]));
    setSetting('playerNames', kept);
    setTyped(null);
    onStart(kept);
  };

  return (
    <InfoModal open={open} title={t.title} onClose={onClose}>
      <Text style={[styles.text, { color: pal.quiet }]}>{t.intro}</Text>
      <View style={styles.fields}>
        {SEATS.map((seat) => (
          <View key={seat} style={styles.field}>
            <Text
              aria-hidden
              style={[styles.number, { color: pal.quiet }]}
              importantForAccessibility="no"
            >
              {seat + 1}
            </Text>
            <TextInput
              ref={(input) => {
                inputs.current[seat] = input;
              }}
              accessibilityLabel={t.nameOf(seat + 1)}
              autoCapitalize="words"
              autoComplete="off"
              autoCorrect={false}
              maxLength={MAX_NAME}
              onBlur={() => setFocused((f) => (f === seat ? null : f))}
              onChangeText={(text) =>
                setTyped(names.map((n, i) => (i === seat ? text : n)))
              }
              onFocus={() => setFocused(seat)}
              onSubmitEditing={() =>
                seat < 3 ? inputs.current[seat + 1]?.focus() : start()
              }
              placeholder={strings.player(seat + 1)}
              placeholderTextColor={pal.tileOffText}
              returnKeyType={seat < 3 ? 'next' : 'go'}
              selectTextOnFocus
              submitBehavior={seat < 3 ? 'submit' : 'blurAndSubmit'}
              style={[
                styles.input,
                {
                  backgroundColor: pal.groove,
                  borderColor: focused === seat ? pal.accent : pal.btnBorder,
                  color: pal.text,
                },
              ]}
              value={names[seat]}
            />
          </View>
        ))}
      </View>
      {replaces && (
        <Text style={[styles.text, { color: pal.text }]}>{t.replaces}</Text>
      )}
      <View style={styles.button}>
        <TileButton primary label={t.start} onPress={start} />
      </View>
    </InfoModal>
  );
};

const styles = StyleSheet.create({
  button: { flexDirection: 'row' },
  field: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  fields: { gap: 8 },
  input: {
    borderRadius: 8,
    borderWidth: 2,
    flex: 1,
    // Below 16 px, Safari on phones zooms in on the field.
    fontSize: 16,
    height: 46,
    minWidth: 0,
    outlineStyle: 'none' as never, // web: the border shows the focus
    paddingHorizontal: 12,
  },
  number: {
    fontFamily: FONTS.heading,
    fontSize: 16,
    textAlign: 'center',
    width: 14,
  },
  text: { fontSize: 15, lineHeight: 21 },
});
