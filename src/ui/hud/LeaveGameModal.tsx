import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { usePalette } from '../theme';
import { hudStyles } from './hudStyles';

/** "Leave this game?" confirmation shown when leaving mid-match. */
export const LeaveGameModal: React.FC<{
  open: boolean;
  onStay: () => void;
  onLeave: () => void;
}> = ({ open, onStay, onLeave }) => {
  const pal = usePalette();
  if (!open) return null;

  return (
    <Modal
      transparent
      visible
      onRequestClose={onStay}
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
            Leave this game?
          </Text>
          <Text style={[hudStyles.modalText, { color: pal.text }]}>
            Your match is saved. Resume it from the home screen.
          </Text>
          <View style={hudStyles.row}>
            <Pressable
              onPress={onStay}
              style={[
                hudStyles.button,
                hudStyles.outlinedButton,
                { backgroundColor: pal.btnBg, borderColor: pal.grid },
              ]}
            >
              <Text style={[hudStyles.buttonText, { color: pal.btnText }]}>
                Stay
              </Text>
            </Pressable>
            <Pressable
              onPress={onLeave}
              style={[hudStyles.button, { backgroundColor: pal.accent }]}
            >
              <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
                Leave game
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};
