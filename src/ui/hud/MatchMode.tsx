import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BotLevel } from '../../types';
import { FONTS } from '../fonts';
import { PlayersIcon } from '../home/PlayersIcon';
import { BotIcon, FlameIcon, GlobeIcon } from '../icons/icons';
import { LEVEL_NAME } from '../LevelPicker';
import { usePalette } from '../theme';

/**
 * What kind of match it is: which bots, or people only, or who is online. Large while the dice
 * are thrown, then `small` under whose turn it is.
 */
export const MatchMode: React.FC<{
  botLevel: BotLevel | null;
  /** In a match online, how many play. */
  people?: number;
  small?: boolean;
}> = ({ botLevel, people, small = false }) => {
  const pal = usePalette();
  const bots = 4 - (people ?? 1);
  const words = people
    ? people === 1 && botLevel
      ? `You and 3 ${LEVEL_NAME[botLevel]} bots`
      : botLevel
        ? `${people} online, ${bots} ${LEVEL_NAME[botLevel]} ${bots === 1 ? 'bot' : 'bots'}`
        : '4 players online'
    : botLevel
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
        {people ? (
          <GlobeIcon size={22} color={pal.quiet} />
        ) : botLevel ? (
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
