import React from 'react';
import { Platform, Pressable, StyleSheet, Text, ViewStyle } from 'react-native';
import { PURE_WHITE } from '../colors';
import { shadow } from '../../helpers/shadow';
import { usePalette } from '../theme';

export const PALETTE_FAB_HEIGHT = 44;

export const PaletteFab: React.FC<{ onPress: () => void }> = ({ onPress }) => {
  const pal = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Open the piece palette"
      style={[
        styles.fab,
        { backgroundColor: pal.accent },
        shadow(10),
        Platform.OS === 'web' && WEB_FIXED,
      ]}
    >
      <Text style={styles.label}>Palette</Text>
    </Pressable>
  );
};

// RN Web supports position: fixed (keeps the button on screen while the page
// scrolls); RN's types don't know it.
const WEB_FIXED = { position: 'fixed' } as unknown as ViewStyle;

const styles = StyleSheet.create({
  fab: {
    alignItems: 'center',
    borderRadius: PALETTE_FAB_HEIGHT / 2,
    bottom: 16,
    height: PALETTE_FAB_HEIGHT,
    justifyContent: 'center',
    paddingHorizontal: 14,
    position: 'absolute',
    right: 16,
    zIndex: 40,
  },
  label: { color: PURE_WHITE, fontWeight: '800' },
});
