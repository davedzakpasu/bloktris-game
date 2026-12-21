import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useGame } from '../GameProvider';
import { shadow } from '../helpers/shadow';
import { ORIENTATIONS, PIECES } from '../pieces';
import type { Orientation, PieceId } from '../types';
import { usePalette } from './theme';

// ---------- constants ----------
const COLS = 4;
const GAP = 8; // gap between cards
const CARD_PAD = 6; // inner padding inside each card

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
  onChoose: (pieceId: PieceId, shape: Orientation) => void;
  disabled?: boolean;
};

export const PiecePalette: React.FC<Props> = ({
  onChoose,
  disabled = false,
}) => {
  const { state } = useGame();
  const pal = usePalette();
  const [wrapW, setWrapW] = useState(0);

  const player = state.players[state.current];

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

  const [pieceId, setPieceId] = useState<PieceId | null>(null);

  return (
    <View style={styles.container}>
      {/* Remaining pieces grid */}
      <View
        onLayout={(e) => setWrapW(e.nativeEvent.layout.width)}
        style={[styles.grid, disabled && styles.gridDisabled]}
      >
        {player.remaining.map((id: PieceId) => {
          const preview = ORIENTATIONS[id][0];
          const selected = id === pieceId;
          return (
            <PieceCard
              key={id}
              accent={pal.accent}
              borderColor={pal.grid}
              cardSize={cardSize}
              colorFill={pal.player[player.id].fill}
              disabled={disabled}
              id={id}
              onPress={() => {
                if (disabled) return;
                setPieceId(id);
                onChoose(id, preview);
              }}
              preview={preview}
              selected={selected}
              sizeLabel={PIECES[id].size}
            />
          );
        })}
      </View>
    </View>
  );
};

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
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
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
      accessibilityLabel={`${id} piece, ${sizeLabel} squares`}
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
                <Rect
                  key={`${id}-${x}-${y}`}
                  x={offsetX + x * cell}
                  y={offsetY + y * cell}
                  width={cell}
                  height={cell}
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

// ---------- animated button (kept) ----------
export const AnimatedButton: React.FC<{
  onPress: () => void;
  label: string;
  baseBg: string;
  hoverBg: string;
  pressBg: string;
  textColor: string;
  textColorPressed: string;
  iconDefault: React.ReactNode;
  iconActive: React.ReactNode;
  disabled?: boolean;
}> = ({
  onPress,
  label,
  baseBg,
  hoverBg,
  pressBg,
  textColor,
  textColorPressed,
  iconDefault,
  iconActive,
  disabled,
}) => {
  const [hover, setHover] = useState(false);
  const [press, setPress] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const target = press ? 1 : hover ? 0.5 : 0;
    Animated.timing(anim, {
      duration: press ? 80 : 140,
      easing: press ? Easing.out(Easing.quad) : Easing.inOut(Easing.quad),
      toValue: target,
      useNativeDriver: false,
    }).start();
  }, [hover, press, anim]);

  const bgColor = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [baseBg, hoverBg, pressBg],
  });
  const scale = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.98],
  });
  const isActive = hover || press;

  return (
    <Animated.View
      style={[
        styles.animatedBtnWrap,
        disabled && styles.animatedBtnDisabled,
        { transform: [{ scale }] },
      ]}
    >
      <Pressable
        disabled={disabled}
        onHoverIn={() => setHover(true)}
        onHoverOut={() => setHover(false)}
        onPress={disabled ? undefined : onPress}
        onPressIn={() => setPress(true)}
        onPressOut={() => setPress(false)}
        style={styles.animatedBtnPressable}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.animatedBtnBg,
            { backgroundColor: bgColor as unknown as string },
          ]}
        />
        {isActive ? iconActive : iconDefault}
        <Text
          style={[
            styles.animatedBtnText,
            { color: isActive ? textColorPressed : textColor },
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

// ---------- styles (alphabetized keys & properties) ----------
const styles = StyleSheet.create({
  animatedBtnBg: {
    borderRadius: 6,
  },
  animatedBtnDisabled: {
    opacity: 0.6,
  },
  animatedBtnPressable: {
    alignItems: 'center',
    backgroundColor: COLORS.transparent,
    borderRadius: 6,
    flexDirection: 'row',
    gap: 8,
    padding: 10,
  },
  animatedBtnText: {
    fontWeight: '600',
  },
  animatedBtnWrap: {
    borderRadius: 6,
  },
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
});
