import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { hapticPlace } from '../haptics';
import { setSetting, useSettings } from '../settings';
import { playPlace } from '../sfx';
import { PURE_WHITE } from './colors';
import { FONTS } from './fonts';
import { hudStyles } from './hud/hudStyles';
import { usePalette } from './theme';

/** Sound and vibration switches; vibration only where there is any (phones). */
export const SettingsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const pal = usePalette();
  if (!open) return null;

  return (
    <Modal
      transparent
      visible
      onRequestClose={onClose}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={[hudStyles.overlay, hudStyles.overlayDim]}>
        <View
          accessibilityViewIsModal
          style={[
            hudStyles.modal,
            styles.card,
            { backgroundColor: pal.card, borderColor: pal.grid },
          ]}
        >
          <Text
            accessibilityRole="header"
            style={[hudStyles.modalTitle, { color: pal.text }]}
          >
            Settings
          </Text>
          <SettingRows />
          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={[
              hudStyles.button,
              styles.close,
              { backgroundColor: pal.accentFill },
            ]}
          >
            <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
              Close
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
};

const SettingRows: React.FC = () => {
  const { sound, vibration } = useSettings();
  return (
    <>
      {/* Turning one on gives a taste of it. */}
      <SettingRow
        label="Sound"
        value={sound}
        onChange={(on) => {
          setSetting('sound', on);
          if (on) playPlace();
        }}
      />
      {Platform.OS !== 'web' && (
        <SettingRow
          label="Vibration"
          value={vibration}
          onChange={(on) => {
            setSetting('vibration', on);
            if (on) hapticPlace();
          }}
        />
      )}
    </>
  );
};

const SettingRow: React.FC<{
  label: string;
  value: boolean;
  onChange: (on: boolean) => void;
}> = ({ label, value, onChange }) => {
  const pal = usePalette();
  // react-native-web colours the "on" thumb through a prop of its own.
  const webThumb =
    Platform.OS === 'web' ? { activeThumbColor: PURE_WHITE } : null;
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { color: pal.text }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        thumbColor={PURE_WHITE}
        trackColor={{ false: pal.btnBorder, true: pal.accent }}
        ios_backgroundColor={pal.btnBorder}
        {...webThumb}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: { width: 340 },
  close: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    minHeight: 44,
  },
  label: { fontFamily: FONTS.heading, fontSize: 16 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
});
