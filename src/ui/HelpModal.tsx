// src/ui/HelpModal.tsx
import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { shadow } from '../helpers/shadow';
import { usePalette } from './theme';

type Props = {
  open: boolean;
  onClose: () => void;
  canPlace?: boolean;
};

export const HelpModal: React.FC<Props> = ({ open, onClose, canPlace }) => {
  const pal = usePalette();
  const isWeb = Platform.OS === 'web';

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={open}
    >
      <View style={styles.container}>
        {/* Backdrop that dismisses on press */}
        <Pressable
          accessibilityLabel="Dismiss help"
          accessibilityRole="button"
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: pal.backdrop }]}
        />
        {/* Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: pal.card, borderColor: pal.grid, ...shadow(10) },
          ]}
        >
          {/* Header (no button, tap backdrop to dismiss) */}
          <View style={[styles.header, { borderBottomColor: pal.grid }]}>
            <Text style={[styles.title, { color: pal.text }]}>
              {!isWeb ? `Help` : `Controls`}
            </Text>
          </View>

          {/* Body */}
          <ScrollView
            contentContainerStyle={styles.bodyContent}
            style={styles.bodyScroll}
          >
            {isWeb ? (
              <>
                <Row>
                  <KeyCap label="R" />
                  <Text style={[styles.bodyText, { color: pal.text }]}>
                    Rotate piece (clockwise)
                  </Text>
                </Row>
                <Row>
                  <KeyCap label="F" />
                  <Text style={[styles.bodyText, { color: pal.text }]}>
                    Flip piece (horizontal)
                  </Text>
                </Row>
                <Row>
                  <View style={styles.keyRow}>
                    <KeyCap label="Enter" />
                    <KeyCap label="Space" />
                  </View>
                  <Text style={[styles.bodyText, { color: pal.text }]}>
                    Place at hovered cell
                    {canPlace ? '' : ' (hover a legal cell)'}.
                  </Text>
                </Row>
                <Row>
                  <KeyCap label="Esc" />
                  <Text style={[styles.bodyText, { color: pal.text }]}>
                    Cancel current selection
                  </Text>
                </Row>
              </>
            ) : (
              <>
                <Text style={[styles.bodyText, { color: pal.text }]}>
                  • Tap a legal cell on the board to place the selected piece.
                </Text>
                <Text style={[styles.bodyText, { color: pal.text }]}>
                  • Use the buttons below the board to{' '}
                  <Text style={styles.bold}>Rotate</Text> or{' '}
                  <Text style={styles.bold}>Flip</Text> before placing.
                </Text>
                <Text style={[styles.bodyText, { color: pal.text }]}>
                  • Open the bottom sheet palette to pick any remaining piece.
                </Text>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const KeyCap: React.FC<{ label: string }> = ({ label }) => {
  const pal = usePalette();
  return (
    <View
      style={[
        styles.keycap,
        { backgroundColor: pal.card, borderColor: pal.grid },
      ]}
    >
      <Text style={[styles.keycapText, { color: pal.text }]}>{label}</Text>
    </View>
  );
};

const Row: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <View style={styles.row}>{children}</View>
);

const styles = StyleSheet.create({
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  bodyContent: {
    gap: 12,
    padding: 16,
  },
  bodyScroll: {
    maxHeight: 420,
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 20,
    opacity: 0.95,
  },
  bold: {
    fontWeight: '800',
  },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 720,
    width: '92%',
  },
  container: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    padding: 24,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  keyRow: {
    flexDirection: 'row',
    gap: 6,
  },
  keycap: {
    alignItems: 'center',
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: 'center',
    minWidth: 24,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  keycapText: {
    fontWeight: '700',
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
});
