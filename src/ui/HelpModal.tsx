import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { shadow } from '../helpers/shadow';
import { ALL_PIECES_BONUS, MONOMINO_LAST_BONUS } from '../state/helpers';
import { PURE_WHITE } from './colors';
import { PieceTiles } from './PieceTiles';
import { FONTS } from './fonts';
import { CloseIcon } from './icons/icons';
import { usePalette } from './theme';

type Props = {
  open: boolean;
  onClose: () => void;
};

/** "How to play": the three placement rules, scoring, and the controls. */
export const HelpModal: React.FC<Props> = ({ open, onClose }) => {
  const pal = usePalette();
  const isWeb = Platform.OS === 'web';
  const text = [styles.bodyText, { color: pal.text }];

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={open}
    >
      <View style={styles.container}>
        <Pressable
          accessibilityLabel="Close how to play"
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: pal.backdrop }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            { backgroundColor: pal.card, borderColor: pal.grid },
            shadow(10),
          ]}
        >
          <View style={[styles.header, { borderBottomColor: pal.grid }]}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: pal.text }]}
            >
              How to play
            </Text>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={8}
              onPress={onClose}
              style={[styles.closeButton, { backgroundColor: pal.btnBg }]}
            >
              <CloseIcon size={20} color={pal.text} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.bodyContent}
            style={styles.bodyScroll}
          >
            <Text style={text}>
              Place as many of your 21 pieces on the board as you can. Players
              take turns in order: blue, yellow, red, green.
            </Text>
            <Text style={text}>
              Each color also has a shape on its squares, so you can tell them
              apart without color: blue ●, yellow ▲, red ✕, green ◆.
            </Text>

            <Rule
              diagram="corner"
              title="1. Start in your corner"
              body="Your first piece must cover your corner square."
            />
            <Rule
              diagram="touchCorner"
              title="2. Touch your own pieces only at corners"
              body="Every later piece must touch one of your pieces corner to corner."
            />
            <Rule
              diagram="noEdge"
              title="3. Never along an edge"
              body="Your pieces may not share an edge with each other. Other colors can touch yours anywhere."
            />

            <Section title="When you can’t move">
              <Text style={text}>
                If no piece fits, you are out and your turn is skipped. You can
                also pass to give up the rest of the game. The game ends when
                nobody can move.
              </Text>
            </Section>

            <Section title="Scoring">
              <Text style={text}>• −1 for every square you still hold</Text>
              <Text style={text}>
                • +{ALL_PIECES_BONUS} for placing all 21 pieces
              </Text>
              <Text style={text}>
                • +{MONOMINO_LAST_BONUS} more if your last piece was the single
                square
              </Text>
              <Text style={text}>Highest score wins.</Text>
            </Section>

            <Section title="Controls">
              <Text style={text}>
                • Lift a piece from the tray, then move it onto one of the
                rings: those are the corners where it fits. Tap a ring and the
                piece goes there, turned if it has to be.
              </Text>
              <Text style={text}>
                • While the bots play, you can already line up your next piece.
              </Text>
              <Text style={text}>• Faded pieces fit nowhere any more.</Text>
              {isWeb && (
                <>
                  <Text style={text}>
                    • <Text style={styles.bold}>Mouse:</Text> the piece follows
                    the pointer; click to put it down.
                  </Text>
                  <View style={styles.keyRows}>
                    <KeyRow keys={['←', '↑', '↓', '→']} label="Move" />
                    <KeyRow keys={['R']} label="Rotate" />
                    <KeyRow keys={['F']} label="Flip" />
                    <KeyRow keys={['Enter', 'Space']} label="Place" />
                    <KeyRow keys={['Esc']} label="Put the piece back" />
                  </View>
                </>
              )}
              <Text style={text}>
                • <Text style={styles.bold}>Touch:</Text> drag the piece out of
                the tray and over the board (it floats above your finger), or
                tap where it should go. Tap the piece to put it down.
              </Text>
            </Section>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const pal = usePalette();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: pal.text }]}>{title}</Text>
      {children}
    </View>
  );
};

const Rule: React.FC<{
  diagram: DiagramKind;
  title: string;
  body: string;
}> = ({ diagram, title, body }) => {
  const pal = usePalette();
  return (
    <View style={styles.rule}>
      <RuleDiagram kind={diagram} />
      <View style={styles.ruleText}>
        <Text style={[styles.sectionTitle, { color: pal.text }]}>{title}</Text>
        <Text style={[styles.bodyText, { color: pal.text }]}>{body}</Text>
      </View>
    </View>
  );
};

// ---------- rule diagrams ----------

type DiagramKind = 'corner' | 'touchCorner' | 'noEdge';
const D = 5; // diagrams show a 5×5 corner of the board
const DC = 16; // diagram cell size

const L_PIECE: { x: number; y: number }[] = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
];
const DIAGRAMS: Record<
  DiagramKind,
  {
    cells: { x: number; y: number }[];
    mark: { x: number; y: number; ok: boolean };
    corner?: boolean;
  }
> = {
  // An L covering the corner square.
  corner: { cells: L_PIECE, mark: { x: 0.5, y: 0.5, ok: true }, corner: true },
  // A second piece meeting the first only at a corner point.
  touchCorner: {
    cells: [
      ...L_PIECE,
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 2, y: 2 },
      { x: 2, y: 3 },
    ],
    mark: { x: 2, y: 1, ok: true },
  },
  // A second piece sharing an edge with the first.
  noEdge: {
    cells: [...L_PIECE, { x: 2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }],
    mark: { x: 2, y: 0.5, ok: false },
  },
};

const RuleDiagram: React.FC<{ kind: DiagramKind }> = ({ kind }) => {
  const pal = usePalette();
  const d = DIAGRAMS[kind];
  const size = D * DC;
  const mx = d.mark.x * DC;
  const my = d.mark.y * DC;
  const r = 6;
  return (
    // The rule's text says it all. Hidden on the View: on web, Svg would pass
    // these props on to the DOM, and React warns.
    <View aria-hidden>
      <Svg width={size} height={size}>
        <Rect x={0} y={0} width={size} height={size} fill={pal.boardBg} />
        {Array.from({ length: D * D }, (_, i) => (
          <Rect
            key={`c-${i}`}
            x={(i % D) * DC + 0.5}
            y={Math.floor(i / D) * DC + 0.5}
            width={DC - 1}
            height={DC - 1}
            fill={pal.cellBg}
          />
        ))}
        <PieceTiles cells={d.cells} cell={DC} player={0} />
        {d.corner && (
          <Rect
            x={1.5}
            y={1.5}
            width={DC - 3}
            height={DC - 3}
            fill="none"
            stroke={PURE_WHITE}
            strokeWidth={1.5}
            strokeDasharray="3 2"
          />
        )}
        <Circle
          cx={mx}
          cy={my}
          r={r}
          fill={d.mark.ok ? pal.ghostOk : pal.ghostBad}
          stroke={pal.boardBg}
          strokeWidth={1.5}
        />
        {d.mark.ok ? (
          <>
            <Line
              x1={mx - 3}
              y1={my}
              x2={mx - 1}
              y2={my + 2.5}
              stroke={PURE_WHITE}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Line
              x1={mx - 1}
              y1={my + 2.5}
              x2={mx + 3}
              y2={my - 2.5}
              stroke={PURE_WHITE}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </>
        ) : (
          <>
            <Line
              x1={mx - 2.5}
              y1={my - 2.5}
              x2={mx + 2.5}
              y2={my + 2.5}
              stroke={PURE_WHITE}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Line
              x1={mx + 2.5}
              y1={my - 2.5}
              x2={mx - 2.5}
              y2={my + 2.5}
              stroke={PURE_WHITE}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          </>
        )}
      </Svg>
    </View>
  );
};

// ---------- keyboard rows (web) ----------

const KeyRow: React.FC<{ keys: string[]; label: string }> = ({
  keys,
  label,
}) => {
  const pal = usePalette();
  return (
    <View style={styles.keyRow}>
      {keys.map((k) => (
        <View
          key={k}
          style={[
            styles.keycap,
            { backgroundColor: pal.btnBg, borderColor: pal.grid },
          ]}
        >
          <Text style={[styles.keycapText, { color: pal.text }]}>{k}</Text>
        </View>
      ))}
      <Text style={[styles.bodyText, { color: pal.text }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  bodyContent: {
    gap: 16,
    padding: 16,
  },
  bodyScroll: {
    flexGrow: 0,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.95,
  },
  bold: {
    fontWeight: '800',
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: '90%',
    maxWidth: 560,
    width: '100%',
  },
  closeButton: {
    alignItems: 'center',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  container: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    padding: 16,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  keyRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6,
  },
  keyRows: {
    gap: 6,
    paddingLeft: 12,
  },
  keycap: {
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    minWidth: 28,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  keycapText: {
    fontWeight: '700',
  },
  rule: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 14,
  },
  ruleText: {
    flex: 1,
    gap: 4,
  },
  section: {
    gap: 6,
  },
  sectionTitle: {
    fontFamily: FONTS.heading,
    fontSize: 15,
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 18,
  },
});
