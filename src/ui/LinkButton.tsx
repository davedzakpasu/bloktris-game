import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { usePalette } from './theme';

/** A quiet, text-only button with a full-height touch target. */
export const LinkButton: React.FC<{ label: string; onPress: () => void }> = ({
  label,
  onPress,
}) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Text style={[styles.text, { color: pal.text }]}>{label}</Text>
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
  pressed: { opacity: 0.6 },
  text: {
    fontSize: 13,
    opacity: 0.75,
    textDecorationLine: 'underline',
  },
});
