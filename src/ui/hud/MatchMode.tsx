import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BotLevel } from '../../types';
import { FONTS } from '../fonts';
import { PlayersIcon } from '../home/PlayersIcon';
import { BotIcon, FlameIcon } from '../icons/icons';
import { LEVEL_NAME } from '../LevelPicker';
import { usePalette } from '../theme';

/**
 * What kind of match it is: which bots, or people only. Large while the dice
 * are thrown, then `small` under whose turn it is.
 */
export const MatchMode: React.FC<{
  botLevel: BotLevel | null;
  small?: boolean;
}> = ({ botLevel, small = false }) => {
  const pal = usePalette();
  const words = botLevel
    ? `You vs 3 ${LEVEL_NAME[botLevel]} bots`
    : '4 players, one device';
  const flame = botLevel === 'hard' && (
    <FlameIcon
      size={small ? 15 : 20}
      outer={pal.flame}
      middle={pal.flameLit}
      core={pal.flameCore}
    />
  );
  if (small)
    return (
      <View style={[styles.row, styles.rowSmall]}>
        <Text
          numberOfLines={1}
          style={[styles.wordsSmall, { color: pal.quiet }]}
        >
          {words}
        </Text>
        {!!flame && <View aria-hidden>{flame}</View>}
      </View>
    );
  return (
    <View style={styles.row}>
      <View aria-hidden style={styles.icons}>
        {botLevel ? (
          <BotIcon size={24} color={pal.quiet} />
        ) : (
          <PlayersIcon size={22} />
        )}
        {flame}
      </View>
      <Text style={[styles.words, { color: pal.quiet }]}>{words}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  icons: { alignItems: 'center', flexDirection: 'row', gap: 2 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  rowSmall: { gap: 4 },
  words: { fontFamily: FONTS.heading, fontSize: 16, lineHeight: 22 },
  wordsSmall: { flexShrink: 1, fontSize: 14, lineHeight: 18 },
});
