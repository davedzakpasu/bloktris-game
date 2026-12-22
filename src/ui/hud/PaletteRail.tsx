import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePalette } from '../theme';
import { hudStyles } from './hudStyles';

export const RAIL_W_OPEN = 380;
export const RAIL_W_CLOSED = 132;

/**
 * Collapsible piece rail to the right of the board (wide layout). Collapsed,
 * it narrows to a column holding `collapsedContent` (the piece controls).
 */
export const PaletteRail: React.FC<{
  open: boolean;
  onToggle: () => void;
  title: string;
  height: number;
  collapsedContent: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, onToggle, title, height, collapsedContent, children }) => {
  const pal = usePalette();

  return (
    <View
      style={[
        styles.rail,
        { width: open ? RAIL_W_OPEN : RAIL_W_CLOSED },
        { height, backgroundColor: pal.card, borderColor: pal.grid },
      ]}
    >
      <View style={[styles.header, { borderBottomColor: pal.grid }]}>
        <Text style={[{ color: pal.text }, hudStyles.buttonText]}>
          {open ? title : 'Pieces'}
        </Text>
        <Pressable
          onPress={onToggle}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Hide the pieces' : 'Show the pieces'}
          aria-expanded={open}
          style={[styles.toggle, { backgroundColor: pal.btnBg }]}
        >
          <Text style={[hudStyles.buttonText, { color: pal.btnText }]}>
            {open ? '»' : '«'}
          </Text>
        </Pressable>
      </View>

      {open ? (
        <ScrollView
          style={styles.flex1}
          contentContainerStyle={styles.scrollContent}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.collapsed}>{collapsedContent}</View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  collapsed: { flex: 1, padding: 8 },
  flex1: { flex: 1 },
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    height: 44,
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  rail: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  scrollContent: { gap: 8, padding: 8 },
  toggle: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
});
