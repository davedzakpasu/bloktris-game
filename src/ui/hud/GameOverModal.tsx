import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useGame } from '../../GameProvider';
import { shadow } from '../../helpers/shadow';
import { scoreBreakdown, type ScoreBreakdown } from '../../state/helpers';
import { colorName } from '../colors';
import { Confetti } from '../Confetti';
import { FONTS } from '../fonts';
import { usePalette } from '../theme';
import { HUD_COLORS, hudStyles } from './hudStyles';

/** e.g. "3 squares left" or "All pieces placed +15, single square last +5". */
function describeScore(b: ScoreBreakdown) {
  if (!b.allPlaced)
    return `${b.squaresLeft} square${b.squaresLeft === 1 ? '' : 's'} left`;
  return b.monominoLast
    ? 'All pieces placed +15, single square last +5'
    : 'All pieces placed +15';
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** End-of-match dialog with confetti, ranked scores and what to do next. */
export const GameOverModal: React.FC<{
  onPlayAgain: () => void;
  onMainMenu?: () => void;
}> = ({ onPlayAgain, onMainMenu }) => {
  const { state } = useGame();
  const pal = usePalette();
  const winnerIds = state.winnerIds;
  if (!winnerIds) return null;

  // Against bots, speak to the one human: did they win?
  const humans = state.players.filter((p) => !p.isBot);
  const you = humans.length === 1 ? humans[0] : null;
  const youWon = !!you && winnerIds.includes(you.id);
  const title = !you
    ? 'Game Over 🎉'
    : youWon
      ? winnerIds.length > 1
        ? 'You tied for first! 🎉'
        : 'You win! 🎉'
      : 'You lose';
  // No party for losing to a bot.
  const celebrate = !you || youWon;

  // Best score first; seat order breaks ties.
  const ranked = state.players
    .map((p) => ({ p, b: scoreBreakdown(p, state.history) }))
    .sort((a, z) => z.p.score - a.p.score || a.p.id - z.p.id);

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent>
      <View style={[hudStyles.overlay, hudStyles.overlayDim]}>
        {celebrate && <Confetti count={160} />}
        <View
          style={[
            styles.container,
            { backgroundColor: pal.card, ...shadow(10) },
          ]}
        >
          <Text style={[styles.title, { color: pal.text }]}>{title}</Text>
          <Text style={[styles.text, { color: pal.text }]}>
            Winner{winnerIds.length > 1 ? 's' : ''}:{' '}
            {winnerIds.map((id, i) => (
              <React.Fragment key={id}>
                {i > 0 && ', '}
                <Text
                  style={[{ color: pal.player[id].fill }, hudStyles.display]}
                >
                  {colorName(state.players[id].color)}
                </Text>
              </React.Fragment>
            ))}
          </Text>
          <View style={styles.winnersList}>
            {ranked.map(({ p, b }) => {
              const isWinner = winnerIds.includes(p.id);
              return (
                <View
                  key={p.id}
                  style={[
                    styles.scoreRow,
                    isWinner && styles.scoreRowWinner,
                    {
                      backgroundColor: isWinner
                        ? HUD_COLORS.winnerBg
                        : HUD_COLORS.transparent,
                      borderColor: isWinner
                        ? pal.accentFill
                        : HUD_COLORS.transparent,
                    },
                  ]}
                >
                  <View style={styles.flex1}>
                    <Text
                      style={[
                        { color: pal.player[p.id].fill },
                        isWinner ? hudStyles.bold8 : styles.w600,
                      ]}
                    >
                      {colorName(p.color)}
                    </Text>
                    <Text style={[styles.detail, { color: pal.text }]}>
                      {describeScore(b)}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.score,
                      { color: pal.text },
                      isWinner ? hudStyles.bold8 : styles.w600,
                    ]}
                  >
                    {signed(p.score)}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={hudStyles.row}>
            <Pressable
              accessibilityRole="button"
              onPress={onPlayAgain}
              style={[hudStyles.button, { backgroundColor: pal.accentFill }]}
            >
              <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
                Play again
              </Text>
            </Pressable>
            {onMainMenu && (
              <Pressable
                accessibilityRole="button"
                onPress={onMainMenu}
                style={[
                  hudStyles.button,
                  hudStyles.outlinedButton,
                  { backgroundColor: pal.btnBg, borderColor: pal.grid },
                ]}
              >
                <Text style={[hudStyles.buttonText, { color: pal.btnText }]}>
                  Main menu
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    maxWidth: '90%',
    padding: 24,
    width: 520,
  },
  detail: { fontSize: 12, marginTop: 2, opacity: 0.7 },
  flex1: { flex: 1 },
  score: { fontSize: 18, opacity: 0.9 },
  scoreRow: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  scoreRowWinner: { borderWidth: 1 },
  text: {
    marginBottom: 16,
    textAlign: 'center',
  },
  title: {
    fontFamily: FONTS.display,
    fontSize: 22,
    marginBottom: 8,
    textAlign: 'center',
  },
  w600: { fontWeight: '600' },
  winnersList: { gap: 6, marginBottom: 16 },
});
