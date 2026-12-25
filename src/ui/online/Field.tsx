import React, { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { usePalette } from '../theme';

/** A one-line text field, whose border shows the focus. */
export const Field: React.FC<TextInputProps> = ({
  style,
  onBlur,
  onFocus,
  ...props
}) => {
  const pal = usePalette();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      autoComplete="off"
      autoCorrect={false}
      placeholderTextColor={pal.tileOffText}
      selectTextOnFocus
      {...props}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      style={[
        styles.input,
        {
          backgroundColor: pal.groove,
          borderColor: focused ? pal.accent : pal.btnBorder,
          color: pal.text,
        },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  input: {
    borderRadius: 8,
    borderWidth: 2,
    // Below 16 px, Safari on phones zooms in on the field.
    fontSize: 16,
    height: 46,
    minWidth: 0,
    outlineStyle: 'none' as never, // web: the border shows the focus
    paddingHorizontal: 12,
  },
});
