import React from 'react';
import {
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
import { InfoModal } from './InfoModal';
import { usePalette } from './theme';

/** Sound and vibration switches; vibration only where there is any (phones). */
export const SettingsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => (
  <InfoModal onClose={onClose} open={open} title="Settings">
    <View>
      <SettingRows />
    </View>
  </InfoModal>
);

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
  // The whole row flips the switch, which is small on the web.
  const row = (
    <View style={styles.row}>
      <Text aria-hidden style={[styles.label, { color: pal.text }]}>
        {label}
      </Text>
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
  return Platform.OS === 'web' ? (
    <label style={LABEL}>{row}</label>
  ) : (
    // Screen readers get the switch alone.
    <Pressable
      accessible={false}
      importantForAccessibility="no"
      onPress={() => onChange(!value)}
    >
      {row}
    </Pressable>
  );
};

const LABEL = { cursor: 'pointer' };

const styles = StyleSheet.create({
  label: { fontFamily: FONTS.heading, fontSize: 16 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
});
