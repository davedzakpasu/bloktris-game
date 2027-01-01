import React, { useMemo, useRef } from 'react';
import {
  Animated,
  GestureResponderEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import Svg from 'react-native-svg';
import { ALL_PIECE_IDS, ORIENTATIONS, PIECE_SIZES } from '../pieces';
import type { PieceId, PlayerId, Shape } from '../types';
import { useFocusRing } from '../helpers/useFocusRing';
import { pieceArrives } from './hud/deal';
import { cellsOf, SIDE } from './pieceArt';
import { PieceTiles } from './PieceTiles';
import { useStrings } from '../i18n';
import { usePalette } from './theme';

/** How each piece lies in the tray: on its long side, at most 3 rows high. */
const LYING = Object.fromEntries(
  ALL_PIECE_IDS.map((id) => [
    id,
    ORIENTATIONS[id].find((s) => s[0].length >= s.length && s.length <= 3) ??
      ORIENTATIONS[id][0],
  ]),
) as Record<PieceId, Shape>;

const ROW = 56;
/** A finger or mouse must move this far out of the tray to take a piece along. */
const DRAG_OUT = 12;

type Point = { pageX: number; pageY: number };
type Props = {
  player: PlayerId;
  /** The player's pieces. */
  pieces: PieceId[];
  /** Those that fit nowhere any more: faded, and last. */
  stuck: PieceId[];
  /** In hand: its place in the tray stays empty. */
  heldId: PieceId | null;
  /** 'grid' wraps (beside the board); 1 or 2 are rows that scroll sideways. */
  layout: 'grid' | 1 | 2;
  /** No air above and below the rows. */
  low?: boolean;
  onPick: (id: PieceId, shape: Shape) => void;
  /** The empty place was tapped. */
  onPutBack: () => void;
  /** A piece pulled straight out of the tray, on its way to the board. */
  onDrag: (point: Point, touch: boolean) => void;
  /** The start of a match: the pieces are dealt from left to right. */
  deal: Animated.Value;
};

/** The pieces a player still holds, lying loose, biggest first. */
const TrayBase: React.FC<Props> = ({
  player,
  pieces,
  stuck,
  heldId,
  layout,
  low = false,
  onPick,
  onPutBack,
  onDrag,
  deal,
}) => {
  const pal = usePalette();
  const t = useStrings();
  const grid = layout === 'grid';
  const unit = !grid ? 14 : pieces.length > 15 ? 18 : 23;

  const sorted = useMemo(
    () =>
      [...pieces].sort(
        (a, b) =>
          Number(stuck.includes(a)) - Number(stuck.includes(b)) ||
          PIECE_SIZES[b] - PIECE_SIZES[a],
      ),
    [pieces, stuck],
  );
  // Two rows are filled evenly, always adding to the shorter one.
  const rows = useMemo(() => {
    if (layout !== 2) return [sorted];
    const out: PieceId[][] = [[], []];
    const width = [0, 0];
    for (const id of sorted) {
      const row = width[1] < width[0] ? 1 : 0;
      out[row].push(id);
      width[row] += Math.max(46, LYING[id][0].length * unit + 14) + 4;
    }
    return out;
  }, [sorted, layout, unit]);

  // ---------- pulling a piece out ----------
  const from = useRef<(Point & { id: PieceId; touch: boolean }) | null>(null);
  const leaves = (e: GestureResponderEvent) => {
    const f = from.current;
    if (!f || stuck.includes(f.id)) return false;
    const { pageX, pageY } = e.nativeEvent;
    const across = grid ? f.pageX - pageX : f.pageY - pageY;
    const along = grid ? pageY - f.pageY : pageX - f.pageX;
    return across > DRAG_OUT && across > Math.abs(along);
  };

  const buttons = (ids: PieceId[]) =>
    ids.map((id, i) => (
      <TrayPiece
        key={id}
        id={id}
        player={player}
        unit={unit}
        stuck={stuck.includes(id)}
        away={id === heldId}
        arrival={pieceArrives(deal, i, grid)}
        onStart={(e) => {
          from.current = {
            id,
            pageX: e.nativeEvent.pageX,
            pageY: e.nativeEvent.pageY,
            touch:
              Platform.OS !== 'web' ||
              String((e.nativeEvent as { type?: string }).type).startsWith(
                'touch',
              ),
          };
        }}
        onPress={() => {
          if (id === heldId) onPutBack();
          else onPick(id, LYING[id]);
          // Web: a clicked piece keeps the keyboard focus, and Enter would
          // pick it again instead of placing it.
          if (Platform.OS === 'web')
            (document.activeElement as HTMLElement | null)?.blur();
        }}
      />
    ));

  return (
    <View
      role="group"
      accessibilityLabel={t.tray}
      onMoveShouldSetResponderCapture={leaves}
      onResponderGrant={() => {
        const f = from.current;
        if (f && f.id !== heldId) onPick(f.id, LYING[f.id]);
      }}
      onResponderMove={(e) =>
        onDrag(e.nativeEvent, from.current?.touch ?? true)
      }
      onResponderTerminationRequest={() => false}
      style={[
        grid ? styles.grid : styles.tray,
        { backgroundColor: pal.tray },
        !grid && { height: ROW * layout + (low ? 0 : 10) },
        Platform.OS === 'web' && !grid && PAN_X,
      ]}
    >
      <ScrollView
        horizontal={!grid}
        alwaysBounceVertical={false}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={
          grid ? styles.wrap : [styles.rows, low && styles.rowsLow]
        }
      >
        {grid
          ? buttons(sorted)
          : rows.map((ids, i) => (
              <View key={i} style={styles.row}>
                {buttons(ids)}
              </View>
            ))}
      </ScrollView>
    </View>
  );
};

/** Web: swipes along the tray scroll it, the others are ours. */
const PAN_X = { touchAction: 'pan-x' } as ViewStyle;

// The HUD renders on every step of the preview; the tray needn't.
export const Tray = React.memo(TrayBase);

const TrayPiece: React.FC<{
  id: PieceId;
  player: PlayerId;
  unit: number;
  stuck: boolean;
  away: boolean;
  arrival: ReturnType<typeof pieceArrives>;
  onPress: () => void;
  /** Touched or clicked, before it is known where that leads. */
  onStart: (e: GestureResponderEvent) => void;
}> = ({ id, player, unit, stuck, away, arrival, onPress, onStart }) => {
  const pal = usePalette();
  const t = useStrings();
  const { ring, props } = useFocusRing();
  const shape = LYING[id];
  const cells = useMemo(() => cellsOf(shape), [shape]);
  const size = PIECE_SIZES[id];
  return (
    <Animated.View
      style={arrival}
      onStartShouldSetResponderCapture={(e: GestureResponderEvent) => {
        onStart(e);
        return false;
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.trayPiece(
          id,
          size,
          stuck ? 'stuck' : away ? 'hand' : undefined,
        )}
        onPress={onPress}
        {...props}
        style={(state) => {
          const { hovered } = state as typeof state & { hovered?: boolean };
          return [
            styles.piece,
            (hovered || state.pressed) && !stuck && styles.lifted,
            ring && [styles.focus, { outlineColor: pal.accentText }],
          ];
        }}
      >
        <View aria-hidden style={away ? styles.away : stuck && styles.stuck}>
          <Svg
            width={shape[0].length * unit}
            height={(shape.length + SIDE) * unit}
          >
            <PieceTiles cells={cells} cell={unit} player={player} />
          </Svg>
        </View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  away: { opacity: 0 },
  focus: { outlineOffset: -2, outlineStyle: 'solid', outlineWidth: 2 },
  grid: { borderRadius: 10, flex: 1, minHeight: 70 },
  lifted: { transform: [{ translateY: -3 }] },
  piece: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 46,
    minWidth: 46,
    paddingHorizontal: 7,
    paddingVertical: 5,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: 4, height: ROW },
  rows: { flexDirection: 'column', paddingHorizontal: 10, paddingVertical: 5 },
  rowsLow: { paddingVertical: 0 },
  stuck: { opacity: 0.28 },
  tray: { marginHorizontal: -10 }, // to the edges of the screen
  wrap: {
    alignItems: 'center',
    columnGap: 6,
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    rowGap: 4,
  },
});
