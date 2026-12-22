import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { APP_VERSION, FEEDBACK_URL, RELEASES_URL } from '../../appInfo';
import { hudStyles } from '../hud/hudStyles';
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
  if (!visible) return null;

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
            About Bloktris
          </Text>
          <Text style={[styles.line, { color: pal.text }]}>
            Version {APP_VERSION}
          </Text>
          <Text style={[styles.line, { color: pal.text }]}>
            © 2026 davedzakpasu
          </Text>
          <View style={styles.links}>
            <AboutLink label="What’s new" url={RELEASES_URL} />
            <AboutLink label="Send feedback" url={FEEDBACK_URL} />
          </View>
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
  card: { width: 340 },
  close: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  line: { opacity: 0.85, textAlign: 'center' },
  link: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  links: { gap: 10, marginBottom: 10, marginTop: 16 },
});
