import React, { useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AppLogo } from '../AppLogo';
import { FONTS } from '../fonts';
import { usePalette } from '../theme';
import { HomeBoard } from './HomeBoard';

type Props = {
  /** Show Resume for a started, unfinished match. */
  canResume: boolean;
  onResume: () => void;
  /** Start a new match with this many human players. */
  onNewGame: (humans: 1 | 4) => void;
};

/**
 * The home screen: a board filling the window, the four colours' openings in
 * their corners, and the menu in the open middle of the board.
 */
export const HomeScreen: React.FC<Props> = ({
  canResume,
  onResume,
  onNewGame,
}) => {
  const pal = usePalette();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || size.w !== width || size.h !== height)
      setSize({ w: width, h: height });
  };
  const compact = !!size && Math.min(size.w, size.h) < 500;

  return (
    <View
      style={[styles.root, { backgroundColor: pal.boardBg }]}
      onLayout={onLayout}
    >
      {size && <HomeBoard width={size.w} height={size.h} />}
      <View style={styles.menu}>
        <AppLogo size={compact ? 128 : 152} />
        <Text style={[styles.tagline, { color: pal.text }]}>
          Claim the board, one corner at a time.
        </Text>
        <View style={styles.actions}>
          {canResume && (
            <>
              <MenuButton primary label="Resume match" onPress={onResume} />
              <Text style={[styles.note, { color: pal.text }]}>
                Or start over with a new game:
              </Text>
            </>
          )}
          <MenuButton
            primary={!canResume}
            label="Play vs 3 bots"
            onPress={() => onNewGame(1)}
          />
          <MenuButton
            label="4 players on one device"
            onPress={() => onNewGame(4)}
          />
        </View>
      </View>
    </View>
  );
};

const MenuButton: React.FC<{
  label: string;
  onPress: () => void;
  primary?: boolean;
}> = ({ label, onPress, primary = false }) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(state) => {
        // react-native-web adds hovered/focused to the press state.
        const { pressed, hovered, focused } = state as typeof state & {
          hovered?: boolean;
          focused?: boolean;
        };
        return [
          styles.button,
          primary
            ? { backgroundColor: pal.accent, borderColor: pal.accent }
            : {
                backgroundColor: hovered ? pal.btnHover : pal.btnBg,
                borderColor: pal.grid,
              },
          ((primary && hovered) || focused) && {
            borderColor: pal.accentText,
          },
          pressed && styles.buttonActive,
        ];
      }}
    >
      <Text style={[styles.buttonText, { color: pal.btnText }]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  actions: {
    alignSelf: 'stretch',
    gap: 10,
    marginTop: 8,
  },
  button: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 50,
    paddingHorizontal: 20,
  },
  buttonActive: {
    opacity: 0.85,
  },
  buttonText: {
    fontFamily: FONTS.heading,
    fontSize: 16,
  },
  menu: {
    alignItems: 'center',
    gap: 14,
    maxWidth: '86%',
    width: 300,
  },
  note: {
    fontSize: 14,
    marginTop: 6,
    opacity: 0.7,
    textAlign: 'center',
  },
  root: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  tagline: {
    fontSize: 16,
    opacity: 0.85,
    textAlign: 'center',
  },
});
