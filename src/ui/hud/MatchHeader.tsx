import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';
import type { PlayerId } from '../../types';
import { FONTS } from '../fonts';
import { IconButton } from '../IconButton';
import { HelpIcon, HomeIcon, SettingsIcon } from '../icons/icons';
import { PlayerSwatch } from '../PlayerSwatch';
import { usePalette } from '../theme';

/** Letters that fit at full size; a long name makes for more. */
const LONG_TITLE = 15;

/** Whose turn it is, with help, settings and the way home. */
export const MatchHeader: React.FC<{
  title: string;
  /** The player the title is about. */
  player?: PlayerId;
  /** Under the title: what kind of match it is. */
  mode?: React.ReactNode;
  wide: boolean;
  tight: boolean;
  low?: boolean;
  onHelp: () => void;
  onSettings: () => void;
  onLeave: () => void;
  leaveLabel?: string;
}> = ({
  title,
  player,
  mode,
  wide,
  tight,
  low = false,
  onHelp,
  onSettings,
  onLeave,
  leaveLabel,
}) => {
  const t = useStrings();
  const home = (
    <IconButton label={leaveLabel ?? t.leaveGame} onPress={onLeave}>
      {(color) => <HomeIcon size={23} color={color} />}
    </IconButton>
  );
  const pal = usePalette();
  return (
    <View style={[styles.row, wide && !low && styles.rowWide]}>
      {!wide && home}
      <View style={[styles.titleRow, !wide && styles.titleNarrow]}>
        {player !== undefined && (
          <PlayerSwatch player={player} size={wide ? 24 : 18} />
        )}
        <View style={styles.words}>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            numberOfLines={1}
            style={[
              styles.title,
              wide && styles.titleWide,
              (tight || title.length > LONG_TITLE) &&
                (wide ? styles.titleWideTight : styles.titleTight),
              low && styles.titleLow,
              { color: pal.text },
            ]}
          >
            {title}
          </Text>
          {mode}
        </View>
      </View>
      <IconButton label={t.settings} onPress={onSettings}>
        {(color) => <SettingsIcon size={23} color={color} />}
      </IconButton>
      <IconButton label={t.howToPlay} onPress={onHelp}>
        {(color) => <HelpIcon size={23} color={color} />}
      </IconButton>
      {wide && home}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { alignItems: 'center', flexDirection: 'row' },
  // Room for the mode too, so nothing moves when it comes in after the roll.
  rowWide: { minHeight: 56 },
  title: { fontFamily: FONTS.display, fontSize: 22, lineHeight: 26 },
  titleLow: { lineHeight: 26 },
  titleNarrow: { gap: 7, marginLeft: 4 },
  titleRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 9,
  },
  titleTight: { fontSize: 18 },
  titleWide: { fontSize: 30, lineHeight: 36 },
  titleWideTight: { fontSize: 23 },
  words: { flex: 1 },
});
