import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../helpers/useReducedMotion';
import { edition } from '../../edition';
import { useStrings } from '../../i18n';
import { ROOMS_URL } from '../../online/config';
import { useInvitation } from '../../online/invite';
import { roomLink } from '../../online/roomLink';
import { useShare } from '../../share';
import type { BotLevel, PlacedPiece } from '../../types';
import { AppLogo } from '../AppLogo';
import { HelpModal } from '../HelpModal';
import { ConfirmModal } from '../hud/ConfirmModal';
import { markHelpSeen } from '../hud/useFirstRunHelp';
import { IconButton } from '../IconButton';
import {
  BotIcon,
  GlobeIcon,
  PauseIcon,
  PlayIcon,
  SettingsIcon,
  ShareIcon,
} from '../icons/icons';
import { LevelPicker } from '../LevelPicker';
import { LinkButton } from '../LinkButton';
import { OnlineModal } from '../online/OnlineModal';
import { liveMatch, useRoom } from '../online/useRoom';
import { Said } from '../Said';
import { SettingsModal } from '../SettingsModal';
import { usePalette } from '../theme';
import { AboutModal } from './AboutModal';
import { LevelMark } from './LevelMark';
import { LOGO_INTRO_MS, LogoIntro } from './LogoIntro';
import { MenuTile } from './MenuTile';
import { PiMenu } from './PiMenu';
import { PlayersIcon } from './PlayersIcon';
import { PlayersModal } from './PlayersModal';
import { Tagline } from './Tagline';
import { BoardScene, CAMERA_MS } from './scene/BoardScene';
import { besideMenu, betweenMenu } from './scene/camera';

type Props = {
  /** Show Resume for a started, unfinished match. */
  canResume: boolean;
  /** What Resume would open, e.g. "Your turn (Blue), 14 pieces left". */
  resumeSummary?: string;
  /** How its bots play. */
  resumeLevel?: BotLevel;
  /** The pieces of the match Resume would open, for the board. */
  match?: PlacedPiece[];
  /** Back from a match: the camera swings back from over the board. */
  returning?: boolean;
  onResume: () => void;
  /** Start a new match with this many human players, and their names. */
  onNewGame: (humans: 1 | 4, names?: string[]) => void;
  /** The match in the player's online room is on. */
  onOnline?: () => void;
};

type Box = { y: number; width: number; height: number };

/** Reports a view's place and size, but only when they change. */
const useBox = () => {
  const [box, setBox] = useState<Box | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { y, width, height } = e.nativeEvent.layout;
    setBox((old) =>
      old && old.y === y && old.width === width && old.height === height
        ? old
        : { y, width, height },
    );
  };
  return [box, onLayout] as const;
};

const NO_PIECES: PlacedPiece[] = [];
/** The menu is gone well before the camera arrives. */
const MENU_OUT_MS = 420;

// The logo comes together once per launch, not on every visit.
let introPlayed = false;

/**
 * The home screen: the board on its table with the menu beside it (wide
 * windows) or above and below it (phones). The board shows the match Resume
 * would open, or plays one by itself. Starting a match slides the menu away
 * while the camera moves over the board.
 */
export const HomeScreen: React.FC<Props> = ({
  canResume,
  resumeSummary,
  resumeLevel,
  match,
  returning = false,
  onResume,
  onNewGame,
  onOnline,
}) => {
  const pal = usePalette();
  const t = useStrings();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const [area, onLayout] = useBox();
  const [gap, onGapLayout] = useBox();
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const { said, share } = useShare();
  const [paused, setPaused] = useState(false);
  // A new game waits for a yes when it would replace the saved match.
  const [askNew, setAskNew] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  // An invitation, a room the player is in or why they are out of it opens by
  // itself.
  const invited = useInvitation();
  const [onlineOpen, setOnlineOpen] = useState(() => {
    const view = roomLink.getView();
    return !!ROOMS_URL && (!!invited || view.at === 'room' || !!view.problem);
  });
  // On phones, a link can be tapped at any time.
  useEffect(() => {
    if (!invited) return;
    setAboutOpen(false);
    setSettingsOpen(false);
    setHelpOpen(false);
    setAskNew(false);
    setPlayersOpen(false);
    setOnlineOpen(true);
  }, [invited]);

  const [intro] = useState(() => !introPlayed);
  useEffect(() => {
    introPlayed = true;
  }, []);

  // Leaving: the menu slides out and the camera moves, then the match opens.
  const [leaving, setLeaving] = useState<'clear' | 'dive' | null>(null);
  const out = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const leave = (how: 'clear' | 'dive', open: () => void) => {
    if (leaving) return;
    if (reduceMotion) {
      open();
      return;
    }
    setLeaving(how);
    Animated.timing(out, {
      toValue: 1,
      duration: MENU_OUT_MS,
      delay: 90, // the tile is seen going down first
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
    timer.current = setTimeout(open, CAMERA_MS);
  };
  // The host has started, or the player comes back to a match after a reload.
  const matchOn = !!liveMatch(useRoom());
  useEffect(() => {
    if (!matchOn || !onOnline || reduceMotion === null) return;
    setOnlineOpen(false);
    leave('clear', onOnline);
  }, [matchOn, reduceMotion]);
  const startVsBots = () => leave('clear', () => onNewGame(1));

  const width = area?.width ?? 0;
  const height = area?.height ?? 0;
  const wide = width >= 900 || (width >= 600 && width > height);
  // A phone's own bars take their share, as does each tile beyond three.
  const room = height - insets.top - insets.bottom;
  const roomy = wide ? 560 : ROOMS_URL && canResume ? 724 : 640;
  const short = !!area && room < roomy;
  const tiny = wide && height < 420;
  const logoSize = wide ? (tiny ? 76 : short ? 110 : 184) : short ? 84 : 124;

  const menuLeft = Math.max(24, width * 0.044, (width - 1240) / 2);
  const menuWidth = Math.min(360, width * 0.42);

  const camera = useMemo(() => {
    if (!width || !height) return null;
    if (wide) return besideMenu({ width, height }, menuLeft + menuWidth);
    return gap ? betweenMenu({ width, height }, gap) : null;
  }, [width, height, wide, gap, menuLeft, menuWidth]);

  // On phones the logo leaves upwards and the buttons downwards.
  const slide = (distance: number) => {
    const by = out.interpolate({
      inputRange: [0, 1],
      outputRange: [0, wide ? -width / 2 : distance],
    });
    return {
      opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
      transform: [wide ? { translateX: by } : { translateY: by }],
    };
  };

  const selfPlaying = !canResume && reduceMotion === false;

  return (
    <View
      style={[styles.root, { backgroundColor: pal.boardBg }]}
      onLayout={onLayout}
    >
      {camera && reduceMotion !== null && (
        <BoardScene
          // A saved match can load after the first frame: start afresh.
          key={canResume ? 'saved' : 'demo'}
          width={width}
          height={height}
          menuCamera={camera}
          match={canResume ? (match ?? NO_PIECES) : null}
          leaving={leaving}
          returning={returning}
          paused={paused}
          reduceMotion={reduceMotion}
          delay={intro ? LOGO_INTRO_MS / 2 : 300}
        />
      )}
      <ScrollView
        style={[StyleSheet.absoluteFill, leaving && styles.untouchable]}
        contentContainerStyle={[
          styles.menu,
          wide
            ? [styles.menuWide, { marginLeft: menuLeft, width: menuWidth }]
            : {
                paddingTop: insets.top + (short ? 12 : 28),
                paddingBottom: insets.bottom + 4,
              },
        ]}
        alwaysBounceVertical={false}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[wide ? styles.brandWide : styles.brand, slide(-260)]}
        >
          <View
            role="heading"
            aria-level={1}
            // The logo image has clear space at its sides: line up its letters.
            style={wide && { marginLeft: -logoSize * 0.1 }}
          >
            {intro && reduceMotion === false ? (
              <LogoIntro size={logoSize} />
            ) : (
              <AppLogo
                size={logoSize}
                style={
                  intro && reduceMotion === null ? styles.waiting : undefined
                }
              />
            )}
          </View>
          {!tiny && (
            <Tagline
              small={short}
              intro={
                !intro || reduceMotion
                  ? 'none'
                  : reduceMotion === null
                    ? 'wait'
                    : 'play'
              }
            />
          )}
        </Animated.View>
        {!wide && <View style={styles.gap} onLayout={onGapLayout} />}
        <Animated.View
          style={[
            styles.actions,
            short && styles.actionsShort,
            slide(height * 0.6),
          ]}
        >
          {canResume && (
            <MenuTile
              primary
              dense={short}
              label={t.resume}
              detail={resumeSummary}
              icon={<PlayIcon size={34} color={pal.btnText} />}
              mark={
                resumeLevel && (
                  <LevelMark
                    level={resumeLevel}
                    still={reduceMotion !== false}
                  />
                )
              }
              onPress={() => leave('dive', onResume)}
            />
          )}
          <View style={styles.play}>
            <MenuTile
              primary={!canResume}
              dense={short}
              label={t.playBots}
              icon={<BotIcon size={36} color={pal.btnText} />}
              onPress={() => (canResume ? setAskNew(true) : startVsBots())}
            />
            <LevelPicker />
          </View>
          {!!ROOMS_URL && (
            <MenuTile
              dense={short}
              label={t.playOnline}
              icon={<GlobeIcon size={34} color={pal.btnText} />}
              onPress={() => setOnlineOpen(true)}
            />
          )}
          {edition.fourOnDevice && (
            <MenuTile
              dense={short}
              label={t.playDevice}
              icon={<PlayersIcon size={short ? 34 : 38} />}
              onPress={() => setPlayersOpen(true)}
            />
          )}
          <PiMenu />
          <View style={styles.links}>
            <LinkButton
              menu
              label={t.howToPlay}
              onPress={() => setHelpOpen(true)}
            />
            <LinkButton
              menu
              label={t.about}
              onPress={() => setAboutOpen(true)}
            />
            <View style={styles.icons}>
              {selfPlaying && (
                <IconButton
                  label={paused ? t.playBoard : t.pauseBoard}
                  onPress={() => setPaused((p) => !p)}
                >
                  {(color) =>
                    paused ? (
                      <PlayIcon size={20} color={color} />
                    ) : (
                      <PauseIcon size={20} color={color} />
                    )
                  }
                </IconButton>
              )}
              <View>
                <IconButton
                  label={t.shareApp}
                  onPress={() => void share(t.shareText)}
                >
                  {(color) => <ShareIcon size={23} color={color} />}
                </IconButton>
                <Said words={said} />
              </View>
              <IconButton
                label={t.settings}
                onPress={() => setSettingsOpen(true)}
              >
                {(color) => <SettingsIcon size={23} color={color} />}
              </IconButton>
            </View>
          </View>
        </Animated.View>
      </ScrollView>
      <ConfirmModal
        open={askNew}
        title={t.newGame.title}
        message={t.newGame.message}
        cancelLabel={t.newGame.cancel}
        confirmLabel={t.newGame.confirm}
        onCancel={() => setAskNew(false)}
        onConfirm={() => {
          setAskNew(false);
          startVsBots();
        }}
      />
      <PlayersModal
        open={playersOpen}
        replaces={canResume}
        onClose={() => setPlayersOpen(false)}
        onStart={(names) => {
          setPlayersOpen(false);
          leave('clear', () => onNewGame(4, names));
        }}
      />
      {!!ROOMS_URL && (
        <OnlineModal open={onlineOpen} onClose={() => setOnlineOpen(false)} />
      )}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <HelpModal
        open={helpOpen}
        onClose={() => {
          setHelpOpen(false);
          markHelpSeen(); // no need to open it again in the first match
        }}
      />
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    alignSelf: 'center',
    gap: 12,
    maxWidth: 440,
    width: '100%',
  },
  actionsShort: {
    gap: 7,
  },
  brand: {
    alignItems: 'center',
  },
  brandWide: {
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  gap: {
    flex: 1,
    minHeight: 110,
  },
  // Their drawings line up with the edge of the tiles.
  icons: {
    flexDirection: 'row',
    marginLeft: 'auto',
    marginRight: -10,
  },
  links: {
    alignItems: 'center',
    flexDirection: 'row',
    marginLeft: -12,
    zIndex: 1, // what sharing says comes over the tile above
  },
  menu: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  menuWide: {
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 12,
  },
  // The level belongs to the tile above it.
  play: {
    gap: 3,
  },
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  untouchable: {
    pointerEvents: 'none',
  },
  waiting: {
    opacity: 0,
  },
});
