import { StyleSheet } from 'react-native';
import { FONTS } from '../fonts';

export const HUD_COLORS = {
  white: '#fff',
  overlayDim: 'rgba(0,0,0,0.55)',
  disabled: '#9993',
  winnerBg: '#ffffff10',
  transparent: 'transparent',
} as const;

/** Styles shared by the HUD and its dialogs. */
export const hudStyles = StyleSheet.create({
  bold8: { fontWeight: '800' },
  button: {
    alignItems: 'center',
    borderRadius: 8,
    justifyContent: 'center',
    minHeight: 44, // a full touch target
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: {
    fontFamily: FONTS.heading,
  },
  center: {
    alignItems: 'center',
  },
  ctrlDisabled: { opacity: 0.6 },
  // Display font: the wordmark, titles and highlighted names.
  display: { fontFamily: FONTS.display },
  modal: {
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: '92%',
    padding: 20,
    width: 480,
  },
  modalText: {
    marginBottom: 16,
    opacity: 0.85,
    textAlign: 'center',
  },
  modalTitle: {
    fontFamily: FONTS.display,
    fontSize: 18,
    marginBottom: 8,
    textAlign: 'center',
  },
  outlinedButton: { borderWidth: 1 },
  overlay: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    padding: 24,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  overlayDim: { backgroundColor: HUD_COLORS.overlayDim },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap', // on the narrowest phones
    gap: 12,
    justifyContent: 'center',
  },
  whiteText: { color: HUD_COLORS.white },
});
