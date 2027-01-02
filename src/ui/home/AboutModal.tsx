import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_VERSION, FEEDBACK_URL, RELEASES_URL } from '../../appInfo';
import { useStrings } from '../../i18n';
import { edition } from '../../edition';
import { hudStyles } from '../hud/hudStyles';
import { InfoModal } from '../InfoModal';
import { usePalette } from '../theme';

const open = (url: string) => {
  Linking.openURL(url).catch((e) =>
    console.warn('[about] could not open link', e),
  );
};

/** In the same tab: the page has a link back, and matches are saved. */
const goTo = (path: string) => globalThis.location.assign(path);

/** Version, credit and links, opened from the foot of the home menu. */
export const AboutModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open: visible,
  onClose,
}) => {
  const pal = usePalette();
  const t = useStrings().aboutModal;

  return (
    <InfoModal onClose={onClose} open={visible} title={t.title}>
      <View style={styles.lines}>
        <Text style={[styles.line, { color: pal.text }]}>
          {t.version(APP_VERSION)}
        </Text>
        <Text style={[styles.line, { color: pal.text }]}>
          © 2026 davedzakpasu
        </Text>
      </View>
      {edition.outsideLinks && (
        <View style={styles.links}>
          <AboutLink label={t.whatsNew} onPress={() => open(RELEASES_URL)} />
          <AboutLink label={t.feedback} onPress={() => open(FEEDBACK_URL)} />
        </View>
      )}
      {edition.legalPages && (
        <View style={styles.links}>
          <AboutLink label={t.privacy} onPress={() => goTo('/privacy')} />
          <AboutLink label={t.terms} onPress={() => goTo('/terms')} />
        </View>
      )}
    </InfoModal>
  );
};

const AboutLink: React.FC<{ label: string; onPress: () => void }> = ({
  label,
  onPress,
}) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={[
        hudStyles.button,
        hudStyles.outlinedButton,
        { backgroundColor: pal.btnBg, borderColor: pal.btnBorder },
      ]}
    >
      <Text style={[hudStyles.buttonText, { color: pal.btnText }]}>
        {label}
      </Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  line: { opacity: 0.85 },
  lines: { gap: 4 },
  links: { gap: 10 },
});
