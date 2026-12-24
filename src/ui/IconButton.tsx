import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useFocusRing } from '../helpers/useFocusRing';
import { usePalette } from './theme';

/** A quiet icon with a full touch target; its label is for screen readers. */
export const IconButton: React.FC<{
  label: string;
  onPress: () => void;
  children: (color: string) => React.ReactNode;
}> = ({ label, onPress, children }) => {
  const pal = usePalette();
  const { ring, props } = useFocusRing();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.icon,
        pressed && styles.pressed,
        ring && [styles.focus, { outlineColor: pal.accentText }],
      ]}
      {...props}
    >
      {(state) => {
        // react-native-web adds `hovered` to the press state.
        const { hovered } = state as typeof state & { hovered?: boolean };
        return children(hovered ? pal.text : pal.quiet);
      }}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  focus: { outlineOffset: -3, outlineStyle: 'solid', outlineWidth: 3 },
  icon: {
    alignItems: 'center',
    borderRadius: 8,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  pressed: { opacity: 0.6 },
});
