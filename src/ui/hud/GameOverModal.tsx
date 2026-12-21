import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useGame } from '../../GameProvider';
import { shadow } from '../../helpers/shadow';
import { Confetti } from '../Confetti';
import { usePalette } from '../theme';
import { HUD_COLORS, hudStyles } from './hudStyles';

/** End-of-match dialog with confetti, scores and what to do next. */
export const GameOverModal: React.FC<{
  onPlayAgain: () => void;
  onMainMenu?: () => void;
}> = ({ onPlayAgain, onMainMenu }) => {
  const { state } = useGame();
  const pal = usePalette();
  const winnerIds = state.winnerIds;
  if (!winnerIds) return null;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent>
      <View style={[hudStyles.overlay, hudStyles.overlayDim]}>
        <Confetti count={160} />
        <View
          style={[
            styles.container,
            { backgroundColor: pal.card, ...shadow(10) },
          ]}
        >
          <Text style={[styles.title, { color: pal.text }]}>Game Over 🎉</Text>
          <Text style={[styles.text, { color: pal.text }]}>
            Winner{winnerIds.length > 1 ? 's' : ''}:{' '}
            <Text
              style={[
                { color: pal.player[winnerIds[0]].fill },
                hudStyles.bold9,
              ]}
            >
              {state.players[winnerIds[0]].color.toUpperCase()}
            </Text>
          </Text>
          <View style={styles.winnersList}>
            {state.players.map((p) => {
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
                        ? pal.accent
                        : HUD_COLORS.transparent,
                    },
                  ]}
                >
                  <Text
                    style={[
                      { color: pal.player[p.id].fill },
                      isWinner ? hudStyles.bold8 : styles.w600,
                    ]}
                  >
                    {p.color.toUpperCase()}
                  </Text>
                  <Text
                    style={[
                      { color: pal.text },
                      styles.op90,
                      isWinner ? hudStyles.bold8 : styles.w600,
                    ]}
                  >
                    score: {p.score}
                  </Text>
                </View>
              );
            })}
          </View>
          <View style={hudStyles.row}>
            <Pressable
              onPress={onPlayAgain}
              style={[hudStyles.button, { backgroundColor: pal.accent }]}
            >
              <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
                Play again
              </Text>
            </Pressable>
            {onMainMenu && (
              <Pressable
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
  op90: { opacity: 0.9 },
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
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  w600: { fontWeight: '600' },
  winnersList: { gap: 6, marginBottom: 16 },
});
