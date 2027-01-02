import React from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useLanguage, useStrings } from '../i18n';
import { LANGUAGE_NAME, LANGUAGES, type Language } from '../i18n/languages';
import { useFocusRing } from '../helpers/useFocusRing';
import { hapticPlace } from '../haptics';
import { setSetting, useSettings } from '../settings';
import { playPlace } from '../sfx';
import { PURE_WHITE } from './colors';
import { FONTS } from './fonts';
import { InfoModal } from './InfoModal';
import { usePalette } from './theme';

/** Sound and vibration switches, vibration only where there is any (phones),
 *  and the language. */
export const SettingsModal: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => (
  <InfoModal onClose={onClose} open={open} title={useStrings().settings}>
    <View>
      <SettingRows />
    </View>
    <LanguagePicker />
  </InfoModal>
);

const SettingRows: React.FC = () => {
  const { sound, vibration } = useSettings();
  const t = useStrings();
  return (
    <>
      {/* Turning one on gives a taste of it. */}
      <SettingRow
        label={t.sound}
        value={sound}
        onChange={(on) => {
          setSetting('sound', on);
          if (on) playPlace();
        }}
      />
      {Platform.OS !== 'web' && (
        <SettingRow
          label={t.vibration}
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

/** Each language under its own name, for whoever can't read the current one.
 *  Until the player picks one, it is the device's. */
const LanguagePicker: React.FC = () => {
  const pal = usePalette();
  const t = useStrings();
  const current = useLanguage();
  return (
    <View
      accessibilityLabel={t.language}
      accessibilityRole="radiogroup"
      style={styles.languages}
    >
      <Text aria-hidden style={[styles.label, { color: pal.text }]}>
        {t.language}
      </Text>
      <View style={styles.choices}>
        {LANGUAGES.map((language) => (
          <LanguageChoice
            key={language}
            language={language}
            on={language === current}
          />
        ))}
      </View>
    </View>
  );
};

const LanguageChoice: React.FC<{ language: Language; on: boolean }> = ({
  language,
  on,
}) => {
  const pal = usePalette();
  const { ring, props } = useFocusRing();
  return (
    <Pressable
      accessibilityLabel={LANGUAGE_NAME[language]}
      accessibilityLanguage={language}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      aria-checked={on}
      onPress={() => setSetting('language', language)}
      style={[
        styles.choice,
        on
          ? { backgroundColor: pal.accentFillSide, borderColor: pal.accent }
          : { backgroundColor: pal.groove, borderColor: pal.tile },
        ring && [styles.focus, { outlineColor: pal.accentText }],
      ]}
      {...props}
    >
      <Text
        style={[styles.choiceText, { color: on ? pal.btnText : pal.quiet }]}
      >
        {LANGUAGE_NAME[language]}
      </Text>
    </Pressable>
  );
};

const LABEL = { cursor: 'pointer' };

const styles = StyleSheet.create({
  choice: {
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1.5,
    flexBasis: '40%',
    flexGrow: 1,
    justifyContent: 'center',
    minHeight: 44,
  },
  choiceText: { fontFamily: FONTS.heading, fontSize: 14 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  focus: { outlineOffset: 2, outlineStyle: 'solid', outlineWidth: 3 },
  label: { fontFamily: FONTS.heading, fontSize: 16 },
  languages: { gap: 10 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 48,
  },
});
