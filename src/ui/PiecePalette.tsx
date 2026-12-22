import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type KeyDownEvent,
} from 'react-native';
import Svg from 'react-native-svg';
import { useGame } from '../GameProvider';
import { shadow } from '../helpers/shadow';
import { ORIENTATIONS, PIECES } from '../pieces';
import type { Orientation, PieceId, PlayerId } from '../types';
import { usePalette } from './theme';
import { TileFace } from './TileFace';

// ---------- constants ----------
const COLS = 4;
const GAP = 8; // gap between cards
const CARD_PAD = 6; // inner padding inside each card
const TRAY_CARD = 60; // card size in the phone tray (one scrolling row)
/** Height the phone tray needs: a row of cards. */
export const TRAY_HEIGHT = TRAY_CARD + 4;

// centralize colors to satisfy react-native/no-color-literals
const COLORS = {
  accentFocus: '#7b5cff',
  androidRipple: '#ffffff22',
  cardInnerBg: '#1116',
  overlayBlack: '#000000',
  transparent: 'transparent',
} as const;

// ---------- component ----------
type Props = {
  /** Whose pieces to show (null before seats are set). */
  playerId: PlayerId | null;
  onChoose: (pieceId: PieceId, shape: Orientation) => void;
  /** The piece currently held, outlined in the grid. */
  selectedId: PieceId | null;
  disabled?: boolean;
  /** 'grid' (side rail, 4 columns) or 'row' (phone tray, scrolls sideways). */
  layout?: 'grid' | 'row';
};

const PiecePaletteBase: React.FC<Props> = ({
  playerId,
  onChoose,
  selectedId,
  disabled = false,
  layout = 'grid',
}) => {
  const { state } = useGame();
  const pal = usePalette();
  const [wrapW, setWrapW] = useState(0);
  // Cards skip re-rendering when only onPress changes, so they call the
  // latest onChoose through this ref.
  const onChooseRef = useRef(onChoose);
  onChooseRef.current = onChoose;

  const player = playerId === null ? undefined : state.players[playerId];

  // Card size (memoized)
  const cardSize = useMemo(() => {
    if (wrapW <= 0) return 88;
    return Math.floor((wrapW - GAP * (COLS - 1)) / COLS);
  }, [wrapW]);

  if (!player) {
    return (
      <Text style={[styles.setupText, { color: pal.text }]}>Setting up…</Text>
    );
  }

  const cards = player.remaining.map((id: PieceId) => {
    const preview = ORIENTATIONS[id][0];
    const selected = id === selectedId;
    return (
      <PieceCard
        key={id}
        accent={pal.accent}
        borderColor={pal.grid}
        cardSize={layout === 'row' ? TRAY_CARD : cardSize}
        colorFill={pal.player[player.id].fill}
        disabled={disabled}
        id={id}
        onPress={() => {
          if (disabled) return;
          onChooseRef.current(id, preview);
          // Web: a clicked card keeps keyboard focus, which would
          // swallow Enter (re-choosing the piece instead of placing it)
          // and leave a focus ring on the card.
          if (Platform.OS === 'web') {
            (document.activeElement as HTMLElement | null)?.blur();
          }
        }}
        preview={preview}
        selected={selected}
        sizeLabel={PIECES[id].size}
      />
    );
  });

  if (layout === 'row') {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={[styles.tray, disabled && styles.gridDisabled]}
        contentContainerStyle={styles.trayContent}
      >
        {cards}
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      {/* Remaining pieces grid */}
      <View
        onLayout={(e) => setWrapW(e.nativeEvent.layout.width)}
        style={[styles.grid, disabled && styles.gridDisabled]}
      >
        {cards}
      </View>
    </View>
  );
};

// Re-renders only when its own props or the game state change, not on every
// ghost move in the HUD.
export const PiecePalette = React.memo(PiecePaletteBase);

// ---------- card ----------
type CardProps = {
  id: PieceId;
  preview: Orientation;
  selected: boolean;
  colorFill: string;
  borderColor: string;
  accent: string;
  onPress: () => void;
  cardSize: number;
  sizeLabel: number;
  disabled?: boolean;
};

const PieceCardBase: React.FC<CardProps> = ({
  id,
  preview,
  selected,
  colorFill,
  borderColor,
  accent,
  onPress,
  cardSize,
  sizeLabel,
  disabled = false,
}) => {
  const glow = useRef(new Animated.Value(0)).current;
  const hp = useRef(new Animated.Value(0)).current; // hover/press 0..1
  const focusA = useRef(new Animated.Value(0)).current; // focus ring 0..1
  const zero = useRef(new Animated.Value(0)).current; // stable 0 for transforms

  const [hover, setHover] = useState(false);
  const [press, setPress] = useState(false);
  const [focus, setFocus] = useState(false);

  // selected pulsating outline
  useEffect(() => {
    if (!selected) {
      glow.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, {
          duration: 900,
          toValue: 1,
          useNativeDriver: false,
        }),
        Animated.timing(glow, {
          duration: 900,
          toValue: 0,
          useNativeDriver: false,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [selected, glow]);

  const outline = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [accent, COLORS.accentFocus],
  });

  const lift = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -1],
  });

  // hover/press blend
  useEffect(() => {
    const target = press ? 1 : hover ? 0.5 : 0;
    Animated.timing(hp, {
      duration: press ? 80 : 140,
      toValue: target,
      useNativeDriver: false,
    }).start();
  }, [hover, press, hp]);

  const scale = hp.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] });
  const overlayOpacity = hp.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.08],
  });

  // focus ring
  useEffect(() => {
    Animated.timing(focusA, {
      duration: 120,
      toValue: focus ? 1 : 0,
      useNativeDriver: false,
    }).start();
  }, [focus, focusA]);

  // dynamic sizing for SVG cells inside a square card
  const maxDim = Math.max(preview[0].length, preview.length);
  const cell = Math.max(
    6,
    Math.floor((cardSize - CARD_PAD * 2) / (maxDim + 1)),
  );
  const svgW = cell * preview[0].length;
  const svgH = cell * preview.length;
  const offsetX = Math.floor((cardSize - svgW) / 2);
  const offsetY = Math.floor((cardSize - svgH) / 2);

  // keyboard access (web)
  // On web, react-native-web hands over the DOM event, whose nativeEvent is
  // the browser KeyboardEvent: `.key` is there on both platforms.
  const handleKeyDown = (e: KeyDownEvent) => {
    const { key } = e.nativeEvent;
    if (key === 'Enter' || key === ' ') {
      e.preventDefault?.();
      onPress();
    }
  };
  const webOnKeyDown =
    Platform.OS === 'web' ? { onKeyDown: handleKeyDown } : {};

  // pre-compute dynamic fragments (no color literals here)
  const dynOuter = {
    height: cardSize,
    width: cardSize,
  };

  const dynInnerShadow = selected ? shadow(10) : shadow(6);

  const dynInnerBorder = {
    borderColor: selected
      ? (outline as unknown as string)
      : hover || focus
        ? accent
        : borderColor,
    borderWidth: selected ? 2 : hover || focus ? 2 : 1,
    transform: [
      { translateY: (selected ? lift : zero) as unknown as number },
      { scale },
    ],
  };

  const dynOverlay = {
    opacity: overlayOpacity as unknown as number,
  };

  const dynFocusRing = {
    opacity: focusA as unknown as number,
  };

  return (
    <Pressable
      accessibilityLabel={`${id} piece, ${sizeLabel} ${
        sizeLabel === 1 ? 'square' : 'squares'
      }`}
      accessibilityRole="button"
      disabled={disabled}
      focusable
      onBlur={() => setFocus(false)}
      onFocus={() => setFocus(true)}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      onPress={onPress}
      onPressIn={() => setPress(true)}
      onPressOut={() => setPress(false)}
      style={[styles.cardPressable, dynOuter]}
      {...(Platform.OS === 'android'
        ? { android_ripple: { color: COLORS.androidRipple, borderless: false } }
        : {})}
      {...webOnKeyDown}
    >
      <Animated.View
        style={[
          styles.cardInner,
          dynInnerShadow,
          dynInnerBorder,
          disabled && styles.cardInnerDisabled,
        ]}
      >
        {/* hover/press overlay */}
        <Animated.View style={[styles.cardOverlay, dynOverlay]} />

        {/* focus ring */}
        <Animated.View style={[styles.cardFocusRing, dynFocusRing]} />

        <Svg width={cardSize} height={cardSize}>
          {preview.map((row, y) =>
            row.map((v, x) =>
              v ? (
                <TileFace
                  key={`${id}-${x}-${y}`}
                  x={offsetX + x * cell}
                  y={offsetY + y * cell}
                  cell={cell}
                  fill={colorFill}
                  stroke={borderColor}
                />
              ) : null,
            ),
          )}
        </Svg>
      </Animated.View>
    </Pressable>
  );
};

const PieceCard = React.memo(PieceCardBase, (a, b) => {
  return (
    a.selected === b.selected &&
    a.cardSize === b.cardSize &&
    a.colorFill === b.colorFill &&
    a.borderColor === b.borderColor &&
    a.accent === b.accent &&
    a.sizeLabel === b.sizeLabel &&
    a.disabled === b.disabled &&
    a.preview === b.preview
  );
});

// ---------- styles (alphabetized keys & properties) ----------
const styles = StyleSheet.create({
  cardFocusRing: {
    borderColor: COLORS.accentFocus,
    borderRadius: 10,
    borderWidth: 2,
    bottom: -2,
    left: -2,
    position: 'absolute',
    right: -2,
    top: -2,
  },
  cardInner: {
    backgroundColor: COLORS.cardInnerBg,
    borderRadius: 8,
    height: '100%',
    width: '100%',
    zIndex: 0,
  },
  cardInnerDisabled: {
    opacity: 0.75,
  },
  cardOverlay: {
    backgroundColor: COLORS.overlayBlack,
    borderRadius: 8,
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  cardPressable: {
    height: 0, // overridden via dynOuter
    width: 0, // overridden via dynOuter
  },
  container: {
    gap: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    width: '100%',
  },
  gridDisabled: {
    opacity: 0.5,
  },
  setupText: {
    opacity: 0.8,
  },
  tray: {
    flexGrow: 0,
    height: TRAY_HEIGHT,
  },
  trayContent: {
    alignItems: 'center',
    gap: GAP,
    paddingHorizontal: 2,
  },
});
