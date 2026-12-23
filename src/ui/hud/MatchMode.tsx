import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { BotLevel } from '../../types';
import { FONTS } from '../fonts';
import { PlayersIcon } from '../home/PlayersIcon';
import { BotIcon, FlameIcon } from '../icons/icons';
import { LEVEL_NAME } from '../LevelPicker';
import { usePalette } from '../theme';

/** What kind of match the dice are for: which bots, or people only. */
export const MatchMode: React.FC<{ botLevel: BotLevel | null }> = ({
  botLevel,
}) => {
  const pal = usePalette();
  return (
    <View style={styles.row}>
      <View aria-hidden style={styles.icons}>
        {botLevel ? (
          <BotIcon size={24} color={pal.quiet} />
        ) : (
          <PlayersIcon size={22} />
        )}
        {botLevel === 'hard' && (
          <FlameIcon
            size={20}
            outer={pal.flame}
            middle={pal.flameLit}
            core={pal.flameCore}
          />
        )}
      </View>
      <Text style={[styles.words, { color: pal.quiet }]}>
        {botLevel
          ? `You vs 3 ${LEVEL_NAME[botLevel]} bots`
          : '4 players, one device'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  icons: { alignItems: 'center', flexDirection: 'row', gap: 2 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 9 },
  words: { fontFamily: FONTS.heading, fontSize: 16, lineHeight: 22 },
});
