import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { usePalette } from '../theme';
import { hudStyles } from './hudStyles';

/** A yes/no dialog, e.g. "Leave this game?" or "Pass for the rest of the game?". */
export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  /** Colour of the confirm button; the accent colour by default. */
  confirmColor?: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  confirmColor,
  onCancel,
  onConfirm,
}) => {
  const pal = usePalette();
  if (!open) return null;

  return (
    <Modal
      transparent
      visible
      onRequestClose={onCancel}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={[hudStyles.overlay, hudStyles.overlayDim]}>
        <View
          style={[
            hudStyles.modal,
            { backgroundColor: pal.card, borderColor: pal.grid },
          ]}
        >
          <Text style={[hudStyles.modalTitle, { color: pal.text }]}>
            {title}
          </Text>
          <Text style={[hudStyles.modalText, { color: pal.text }]}>
            {message}
          </Text>
          <View style={hudStyles.row}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={[
                hudStyles.button,
                hudStyles.outlinedButton,
                { backgroundColor: pal.btnBg, borderColor: pal.grid },
              ]}
            >
              <Text style={[hudStyles.buttonText, { color: pal.btnText }]}>
                {cancelLabel}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirm}
              style={[
                hudStyles.button,
                { backgroundColor: confirmColor ?? pal.accentFill },
              ]}
            >
              <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
                {confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};
