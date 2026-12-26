import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { APP_NAME } from '../../appInfo';
import { signIn, tip, usePiUsername } from '../../pi/pi';
import { TIP } from '../../pi/tip';
import { hudStyles } from '../hud/hudStyles';
import { InfoModal } from '../InfoModal';
import { LinkButton } from '../LinkButton';
import { usePalette } from '../theme';

const NOTES = {
  paid: `Thank you for supporting ${APP_NAME}!`,
  cancelled: 'Payment cancelled.',
  failed: 'The payment didn’t go through. Please try again.',
} as const;

/** Signing in with Pi and supporting the game, in the home menu. */
export const PiMenu: React.FC = () => {
  const pal = usePalette();
  const username = usePiUsername();
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<keyof typeof NOTES | null>(null);

  const enter = async () => {
    if (status === 'busy') return;
    setStatus('busy');
    try {
      await signIn();
      setStatus('idle');
    } catch (e) {
      console.warn('[pi] sign-in failed', e);
      setStatus('failed');
    }
  };

  const support = async () => {
    setOpen(false); // or it would lie over Pi's payment sheet
    try {
      setNote(await tip());
    } catch (e) {
      console.warn('[pi] payment failed', e);
      setNote('failed');
    }
    setOpen(true);
  };

  if (!username) {
    return (
      <View style={styles.row}>
        <LinkButton
          menu
          label={
            status === 'busy'
              ? 'Signing in…'
              : status === 'failed'
                ? 'Sign-in failed. Try again in the Pi Browser'
                : 'Sign in with Pi'
          }
          onPress={enter}
        />
      </View>
    );
  }

  return (
    <>
      <View style={styles.row}>
        <LinkButton
          menu
          label={`@${username}`}
          hint={`Opens your Pi account in ${APP_NAME}`}
          onPress={() => {
            setNote(null);
            setOpen(true);
          }}
        />
      </View>
      <InfoModal
        onClose={() => setOpen(false)}
        open={open}
        title={`@${username}`}
      >
        <Text style={{ color: pal.text }}>
          {note
            ? NOTES[note]
            : `You’re signed in with Pi. ${APP_NAME} is free to play: a tip helps to keep it going.`}
        </Text>
        {note !== 'paid' && (
          <Pressable
            accessibilityRole="button"
            onPress={support}
            style={[
              hudStyles.button,
              styles.support,
              { backgroundColor: pal.accentFill },
            ]}
          >
            <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
              Support {APP_NAME} with {TIP.amount} Pi
            </Text>
          </Pressable>
        )}
      </InfoModal>
    </>
  );
};

const styles = StyleSheet.create({
  // In line with the menu's links below.
  row: { flexDirection: 'row', marginLeft: -12 },
  support: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
});
