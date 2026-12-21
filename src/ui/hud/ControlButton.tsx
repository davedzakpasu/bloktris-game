import React, { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { HUD_COLORS, hudStyles } from './hudStyles';

type IconCmp = React.FC<{ size?: number; color?: string }>;

/** Small button with an icon and press feedback (icon swaps when pressed). */
export const ControlButton: React.FC<{
  label: string;
  onPress: () => void;
  bg: string;
  activeBg: string;
  textColor: string;
  textColorActive: string;
  Icon: IconCmp;
  IconActive: IconCmp;
  disabled?: boolean;
}> = ({
  label,
  onPress,
  bg,
  activeBg,
  textColor,
  textColorActive,
  Icon,
  IconActive,
  disabled,
}) => {
  const [pressed, setPressed] = useState(false);
  const color = pressed ? textColorActive : textColor;
  const IconNow = pressed ? IconActive : Icon;

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => setPressed(true)}
      onPressOut={() => setPressed(false)}
      style={[
        styles.base,
        disabled && hudStyles.ctrlDisabled,
        {
          backgroundColor: disabled
            ? HUD_COLORS.disabled
            : pressed
              ? activeBg
              : bg,
        },
      ]}
    >
      <IconNow size={18} color={color} />
      <Text style={[hudStyles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
