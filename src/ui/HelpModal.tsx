import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { useStrings } from '../i18n';
import { PURE_WHITE } from './colors';
import { PieceTiles } from './PieceTiles';
import { FONTS } from './fonts';
import { InfoModal } from './InfoModal';
import { usePalette } from './theme';

type Props = {
  open: boolean;
  onClose: () => void;
};

/** "How to play": the three placement rules, scoring, and the controls. */
export const HelpModal: React.FC<Props> = ({ open, onClose }) => {
  const pal = usePalette();
  const { help: t, howToPlay, rotate, flip, place } = useStrings();
  const isWeb = Platform.OS === 'web';
  const text = [styles.bodyText, { color: pal.text }];

  return (
    <InfoModal maxWidth={560} onClose={onClose} open={open} title={howToPlay}>
      <Text style={text}>{t.goal}</Text>
      <Text style={text}>{t.shapes}</Text>

      <Rule diagram="corner" {...t.corner} />
      <Rule diagram="touchCorner" {...t.touchCorner} />
      <Rule diagram="noEdge" {...t.noEdge} />

      <Section title={t.stuckTitle}>
        <Text style={text}>{t.stuck}</Text>
      </Section>

      <Section title={t.scoringTitle}>
        {t.scoring.map((line) => (
          <Text key={line} style={text}>
            {line}
          </Text>
        ))}
      </Section>

      <Section title={t.controlsTitle}>
        {t.controls.map((line) => (
          <Text key={line} style={text}>
            {line}
          </Text>
        ))}
        {isWeb && (
          <>
            <Text style={text}>
              • <Text style={styles.bold}>{t.mouse}</Text> {t.mouseText}
            </Text>
            <View style={styles.keyRows}>
              <KeyRow keys={['←', '↑', '↓', '→']} label={t.move} />
              <KeyRow keys={['R']} label={rotate} />
              <KeyRow keys={['F']} label={flip} />
              <KeyRow keys={[t.enter, t.space]} label={place} />
              <KeyRow keys={[t.esc]} label={t.putBack} />
            </View>
          </>
        )}
        <Text style={text}>
          • <Text style={styles.bold}>{t.touch}</Text> {t.touchText}
        </Text>
      </Section>
    </InfoModal>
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
              stroke={pal.boardBg}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Line
              x1={mx - 1}
              y1={my + 2.5}
              x2={mx + 3}
              y2={my - 2.5}
              stroke={pal.boardBg}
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
              stroke={pal.boardBg}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Line
              x1={mx + 2.5}
              y1={my - 2.5}
              x2={mx - 2.5}
              y2={my + 2.5}
              stroke={pal.boardBg}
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
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.95,
  },
  bold: {
    fontWeight: '800',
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
});
