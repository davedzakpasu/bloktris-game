import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { usePalette } from './theme';

/** A quiet, text-only button with a full-height touch target. */
export const LinkButton: React.FC<{
  label: string;
  onPress: () => void;
  /** For a row of links: no underline, closer together. */
  menu?: boolean;
  /** What it does, for screen readers. */
  hint?: string;
}> = ({ label, onPress, menu = false, hint }) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        menu && styles.menuButton,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          menu ? styles.menuText : styles.text,
          { color: menu ? pal.quiet : pal.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    alignSelf: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
  },
  menuButton: { paddingHorizontal: 12 },
  menuText: { fontSize: 15 },
  pressed: { opacity: 0.6 },
  text: {
    fontSize: 13,
    opacity: 0.75,
    textDecorationLine: 'underline',
  },
});
