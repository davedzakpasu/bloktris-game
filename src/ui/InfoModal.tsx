import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useStrings } from '../i18n';
import { shadow } from '../helpers/shadow';
import { FONTS } from './fonts';
import { CloseIcon } from './icons/icons';
import { usePalette } from './theme';

/**
 * The frame of the dialogs with nothing to decide (How to play, Settings,
 * About): a title with an X that stays put while the body scrolls. The X, a
 * tap outside and Back / Esc all close it. Questions use ConfirmModal.
 */
export const InfoModal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: number;
  /** What the X does, where it does more than close. */
  closeLabel?: string;
  /** Whether a tap outside closes it too. */
  closeOutside?: boolean;
  children: React.ReactNode;
}> = ({
  open,
  title,
  onClose,
  maxWidth = 340,
  closeLabel,
  closeOutside = true,
  children,
}) => {
  const pal = usePalette();
  const t = useStrings();

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
      transparent
      visible={open}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <View style={styles.container}>
          {/* For pointers only: keyboards and screen readers have the X. Not a
            Pressable, which would take the dialog's first focus on web. */}
          <View
            aria-hidden
            onResponderRelease={closeOutside ? onClose : undefined}
            onStartShouldSetResponder={() => true}
            style={[styles.backdrop, { backgroundColor: pal.backdrop }]}
            testID="modal-backdrop"
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.card,
              { backgroundColor: pal.card, borderColor: pal.grid, maxWidth },
              shadow(10),
            ]}
          >
            <View style={[styles.header, { borderBottomColor: pal.grid }]}>
              <Text
                accessibilityRole="header"
                style={[styles.title, { color: pal.text }]}
              >
                {title}
              </Text>
              <Pressable
                accessibilityLabel={closeLabel ?? t.close}
                accessibilityRole="button"
                onPress={onClose}
                style={styles.close}
              >
                <View
                  style={[styles.closeDisc, { backgroundColor: pal.btnBg }]}
                >
                  <CloseIcon size={20} color={pal.text} />
                </View>
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={styles.bodyContent}
              keyboardShouldPersistTaps="handled"
              style={styles.body}
            >
              {children}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    bottom: 0,
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  body: { flexGrow: 0 },
  bodyContent: { gap: 16, padding: 16 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    maxHeight: '90%',
    width: '100%',
  },
  // A 44 pt target around a smaller disc.
  close: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  closeDisc: {
    alignItems: 'center',
    borderRadius: 16,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  container: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 16,
  },
  fill: { flex: 1 },
  // The disc, not its target, lines up with the body's right edge.
  header: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 10,
    paddingVertical: 6,
  },
  title: { flexShrink: 1, fontFamily: FONTS.display, fontSize: 18 },
});
