import React, { useState } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { APP_VERSION } from '../../appInfo';
import { AppLogo } from '../AppLogo';
import { FONTS } from '../fonts';
import { ConfirmModal } from '../hud/ConfirmModal';
import { LinkButton } from '../LinkButton';
import { SettingsModal } from '../SettingsModal';
import { usePalette } from '../theme';
import { AboutModal } from './AboutModal';
import { HomeBoard } from './HomeBoard';

type Props = {
  /** Show Resume for a started, unfinished match. */
  canResume: boolean;
  /** What Resume would open, e.g. "Vs 3 bots · Your turn (Blue)". */
  resumeSummary?: string;
  onResume: () => void;
  /** Start a new match with this many human players. */
  onNewGame: (humans: 1 | 4) => void;
};

type Size = { width: number; height: number };

/** Reports a view's size, but only when it changes. */
const useSize = () => {
  const [size, setSize] = useState<Size | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((old) =>
      old && old.width === width && old.height === height
        ? old
        : { width, height },
    );
  };
  return [size, onLayout] as const;
};

/**
 * The home screen: a board filling the window, the four colours' openings in
 * their corners, and the menu on a panel in the open middle of the board.
 * Short windows get a denser menu; if it still doesn't fit, it scrolls.
 */
export const HomeScreen: React.FC<Props> = ({
  canResume,
  resumeSummary,
  onResume,
  onNewGame,
}) => {
  const pal = usePalette();
  const [size, onLayout] = useSize();
  const [menu, onMenuLayout] = useSize();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // The new game waiting for a yes, as it would replace the saved match.
  const [askNew, setAskNew] = useState<1 | 4 | null>(null);
  const newGame = (humans: 1 | 4) =>
    canResume ? setAskNew(humans) : onNewGame(humans);
  const short = !!size && size.height < 560;
  const compact = !!size && Math.min(size.width, size.height) < 500;
  const logoSize = short ? 88 : compact ? 128 : 152;

  return (
    <View
      style={[styles.root, { backgroundColor: pal.boardBg }]}
      onLayout={onLayout}
    >
      {size && (
        <HomeBoard width={size.width} height={size.height} menu={menu} />
      )}
      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={styles.scroll}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.menu, short && styles.menuShort]}
          onLayout={onMenuLayout}
        >
          <View role="heading" aria-level={1}>
            <AppLogo size={logoSize} />
          </View>
          <Text style={[styles.tagline, { color: pal.text }]}>
            Claim the board, one corner at a time.
          </Text>
          <View style={[styles.actions, short && styles.actionsShort]}>
            {canResume && (
              <>
                <MenuButton
                  primary
                  dense={short}
                  label="Resume match"
                  onPress={onResume}
                />
                {!!resumeSummary && (
                  <Text style={[styles.summary, { color: pal.text }]}>
                    {resumeSummary}
                  </Text>
                )}
                <Text style={[styles.note, { color: pal.text }]}>
                  Or start over with a new game:
                </Text>
              </>
            )}
            <MenuButton
              primary={!canResume}
              dense={short}
              label="Play vs 3 bots"
              onPress={() => newGame(1)}
            />
            <MenuButton
              dense={short}
              label="4 players on one device"
              onPress={() => newGame(4)}
            />
          </View>
          {/* Its touch target's blank space closes the panel, like the
              clear space round the logo at the top. */}
          <View style={styles.links}>
            <LinkButton
              label="Settings"
              onPress={() => setSettingsOpen(true)}
            />
            <LinkButton
              label={`About · v${APP_VERSION}`}
              onPress={() => setAboutOpen(true)}
            />
          </View>
        </View>
      </ScrollView>
      <ConfirmModal
        open={askNew !== null}
        title="Start a new game?"
        message="It replaces your saved match once the dice roll is done."
        cancelLabel="Keep my match"
        confirmLabel="New game"
        onCancel={() => setAskNew(null)}
        onConfirm={() => {
          setAskNew(null);
          if (askNew) onNewGame(askNew);
        }}
      />
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </View>
  );
};

const MenuButton: React.FC<{
  label: string;
  onPress: () => void;
  primary?: boolean;
  /** 44 px tall instead of 50, for short windows. */
  dense?: boolean;
}> = ({ label, onPress, primary = false, dense = false }) => {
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
          dense && styles.buttonDense,
          primary
            ? {
                backgroundColor: pal.accent,
                borderColor: hovered ? pal.accentText : pal.accent,
              }
            : {
                backgroundColor: hovered ? pal.btnHover : pal.btnBg,
                borderColor: hovered ? pal.accentText : pal.btnBorder,
              },
          // Keyboard focus: a ring outside the button, unlike hover's border.
          focused && [styles.focusRing, { outlineColor: pal.accentText }],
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
  actionsShort: {
    gap: 8,
    marginTop: 2,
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
  buttonDense: {
    minHeight: 44,
  },
  buttonText: {
    fontFamily: FONTS.heading,
    fontSize: 16,
  },
  focusRing: {
    outlineOffset: 3,
    outlineStyle: 'solid',
    outlineWidth: 2,
  },
  links: { flexDirection: 'row', marginTop: -10 },
  menu: {
    alignItems: 'center',
    gap: 14,
    maxWidth: '86%',
    width: 300,
  },
  menuShort: {
    gap: 10,
  },
  note: {
    fontSize: 14,
    marginTop: 6,
    opacity: 0.7,
    textAlign: 'center',
  },
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  scroll: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 12,
  },
  summary: {
    fontSize: 14,
    textAlign: 'center',
  },
  tagline: {
    fontSize: 16,
    opacity: 0.85,
    textAlign: 'center',
  },
});
