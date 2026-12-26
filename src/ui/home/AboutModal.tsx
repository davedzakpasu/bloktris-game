import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  APP_NAME,
  APP_VERSION,
  FEEDBACK_URL,
  RELEASES_URL,
} from '../../appInfo';
import { edition } from '../../edition';
import { hudStyles } from '../hud/hudStyles';
import { InfoModal } from '../InfoModal';
import { usePalette } from '../theme';

const open = (url: string) => {
  Linking.openURL(url).catch((e) =>
    console.warn('[about] could not open link', e),
  );
};

/** Version, credit and links, opened from the foot of the home menu. */
export const AboutModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open: visible,
  onClose,
}) => {
  const pal = usePalette();

  return (
    <InfoModal onClose={onClose} open={visible} title={`About ${APP_NAME}`}>
      <View style={styles.lines}>
        <Text style={[styles.line, { color: pal.text }]}>
          Version {APP_VERSION}
        </Text>
        <Text style={[styles.line, { color: pal.text }]}>
          © 2026 davedzakpasu
        </Text>
      </View>
      {edition.outsideLinks && (
        <View style={styles.links}>
          <AboutLink label="What’s new" url={RELEASES_URL} />
          <AboutLink label="Send feedback" url={FEEDBACK_URL} />
        </View>
      )}
    </InfoModal>
  );
};

const AboutLink: React.FC<{ label: string; url: string }> = ({
  label,
  url,
}) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => open(url)}
      style={[
        hudStyles.button,
        hudStyles.outlinedButton,
        styles.link,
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
  link: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  links: { gap: 10 },
});
