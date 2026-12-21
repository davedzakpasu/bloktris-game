import { StyleSheet } from 'react-native';
import { CHIP_BG, PIP_COLOR, PURE_BLACK, PURE_WHITE } from '../colors';
import { FONTS } from '../fonts';

interface Palette {
  text: string;
  card: string;
  grid: string;
  btnText: string;
  btnBg: string;
}

export const diceRollStyles = (pal: Palette) =>
  StyleSheet.create({
    backdrop: {
      alignItems: 'center',
      bottom: 0,
      justifyContent: 'center',
      left: 0,
      position: 'absolute',
      right: 0,
      top: 0,
      zIndex: 200,
    },
    boldText: {
      color: pal.text,
      fontWeight: '700',
    },
    button: {
      alignItems: 'center',
      borderRadius: 8,
      justifyContent: 'center',
    },
    card: {
      backgroundColor: pal.card,
      borderColor: pal.grid,
      borderRadius: 14,
      borderWidth: 1,
      gap: 14,
      maxWidth: 560,
      minWidth: 360,
      padding: 20,
    },
    centeredGap: {
      alignItems: 'center',
      gap: 20,
    },
    chip: {
      alignItems: 'center',
      backgroundColor: CHIP_BG,
      borderColor: pal.grid,
      borderRadius: 10,
      borderWidth: 1,
      gap: 2,
      paddingVertical: 6,
      width: 56,
    },
    chipRow: {
      flexDirection: 'row',
      gap: 8,
      justifyContent: 'center',
      marginTop: 2,
    },
    colorText: {
      fontWeight: '900',
    },
    diceEmoji: {
      color: pal.btnText,
      fontSize: 24,
    },
    die: {
      backgroundColor: PURE_WHITE,
      borderRadius: 14,
      height: 56,
      position: 'relative',
      shadowColor: PURE_BLACK,
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.18,
      shadowRadius: 12,
      width: 56,
    },
    doneButton: {
      alignSelf: 'center',
      borderRadius: 8,
      marginTop: 4,
      paddingHorizontal: 20,
      paddingVertical: 10,
    },
    doneButtonText: {
      color: PURE_WHITE,
      fontFamily: FONTS.heading,
    },
    infoText: { color: pal.text, opacity: 0.8, textAlign: 'center' },
    item: {
      alignItems: 'center',
      gap: 6,
    },
    pip: {
      backgroundColor: PIP_COLOR,
      borderRadius: 4,
      height: 8,
      position: 'absolute',
      width: 8,
    },
    regularText: {
      color: pal.text,
    },
    rollButton: {
      backgroundColor: pal.btnBg,
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    rollStrong: {
      fontWeight: '900',
    },
    rollText: {
      color: pal.text,
    },
    row: {
      flexDirection: 'row',
      gap: 14,
      justifyContent: 'center',
    },
    smallText: {
      color: pal.text,
      fontSize: 12,
      opacity: 0.8,
    },
    strongText: {
      fontWeight: '900',
    },
    title: {
      color: pal.text,
      fontFamily: FONTS.display,
      fontSize: 18,
      textAlign: 'center',
    },
    whoText: {
      color: pal.text,
      fontSize: 12,
      fontWeight: '800',
      opacity: 0.85,
    },
  });
