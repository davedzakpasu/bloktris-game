import { StyleSheet } from 'react-native';
import { CHIP_BG, PIP_COLOR, PURE_BLACK, PURE_WHITE } from '../colors';
import { FONTS } from '../fonts';

interface Palette {
  text: string;
  card: string;
  grid: string;
  accentText: string;
}

export const diceRollStyles = (pal: Palette) =>
  StyleSheet.create({
    backdrop: {
      alignItems: 'center',
      bottom: 0,
      justifyContent: 'center',
      left: 0,
      padding: 12,
      position: 'absolute',
      right: 0,
      top: 0,
      zIndex: 200,
    },
    card: {
      backgroundColor: pal.card,
      borderColor: pal.grid,
      borderRadius: 14,
      borderWidth: 1,
      gap: 14,
      maxWidth: 560,
      minWidth: 320,
      padding: 20,
    },
    centeredGap: {
      alignItems: 'center',
      gap: 16,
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
    chipTied: { borderColor: pal.accentText },
    colorText: {
      fontWeight: '900',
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
    heading: {
      color: pal.text,
      fontFamily: FONTS.display,
      fontSize: 18,
      textAlign: 'center',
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
    rollStrong: {
      fontWeight: '900',
    },
    rollText: {
      color: pal.text,
    },
    row: {
      flexDirection: 'row',
      gap: 12,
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
    tieText: {
      color: pal.text,
      fontSize: 12,
      opacity: 0.8,
      textAlign: 'center',
    },
    title: {
      color: pal.text,
      fontFamily: FONTS.display,
      fontSize: 18,
      textAlign: 'center',
    },
    tray: {
      borderColor: pal.grid,
      borderRadius: 14,
      borderWidth: 1,
      overflow: 'hidden',
    },
    trayPressed: { borderColor: pal.accentText },
    whoText: {
      color: pal.text,
      fontSize: 12,
      fontWeight: '800',
      opacity: 0.85,
    },
  });
