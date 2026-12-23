import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { PlayerId } from '../../types';
import { FONTS } from '../fonts';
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
  wide: boolean;
  tight: boolean;
  onHelp: () => void;
  onSettings: () => void;
  onLeave: () => void;
}> = ({ title, player, wide, tight, onHelp, onSettings, onLeave }) => {
  const home = (
    <IconButton label="Leave game" onPress={onLeave}>
      {(color) => <HomeIcon size={23} color={color} />}
    </IconButton>
  );
  const pal = usePalette();
  return (
    <View style={styles.row}>
      {!wide && home}
      <View style={[styles.titleRow, !wide && styles.titleNarrow]}>
        {player !== undefined && (
          <PlayerSwatch player={player} size={wide ? 24 : 18} />
        )}
        <Text
          accessibilityRole="header"
          accessibilityLiveRegion="polite"
          numberOfLines={1}
          style={[
            styles.title,
            wide && styles.titleWide,
            (tight || title.length > LONG_TITLE) &&
              (wide ? styles.titleWideTight : styles.titleTight),
            { color: pal.text },
          ]}
        >
          {title}
        </Text>
      </View>
      <IconButton label="Settings" onPress={onSettings}>
        {(color) => <SettingsIcon size={23} color={color} />}
      </IconButton>
      <IconButton label="How to play" onPress={onHelp}>
        {(color) => <HelpIcon size={23} color={color} />}
      </IconButton>
      {wide && home}
    </View>
  );
};

const IconButton: React.FC<{
  label: string;
  onPress: () => void;
  children: (color: string) => React.ReactNode;
}> = ({ label, onPress, children }) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.icon, pressed && styles.pressed]}
    >
      {(state) => {
        const { hovered } = state as typeof state & { hovered?: boolean };
        return children(hovered ? pal.text : pal.quiet);
      }}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  icon: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  pressed: { opacity: 0.6 },
  row: { alignItems: 'center', flexDirection: 'row' },
  title: { flexShrink: 1, fontFamily: FONTS.display, fontSize: 22 },
  titleNarrow: { gap: 7, marginLeft: 4 },
  titleRow: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 9,
  },
  titleTight: { fontSize: 18 },
  titleWide: { fontSize: 30 },
  titleWideTight: { fontSize: 23 },
});
