import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { signIn, tip, usePiUsername } from '../../pi/pi';
import { usePiStrings } from '../../pi/words';
import { TIP } from '../../pi/tip';
import { hudStyles } from '../hud/hudStyles';
import { InfoModal } from '../InfoModal';
import { LinkButton } from '../LinkButton';
import { usePalette } from '../theme';

type Note = 'paid' | 'cancelled' | 'failed';

/** Signing in with Pi and supporting the game, in the home menu. */
export const PiMenu: React.FC = () => {
  const pal = usePalette();
  const t = usePiStrings();
  const username = usePiUsername();
  const [status, setStatus] = useState<'idle' | 'busy' | 'failed'>('idle');
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<Note | null>(null);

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
              ? t.signingIn
              : status === 'failed'
                ? t.signInFailed
                : t.signIn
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
          hint={t.accountHint}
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
        <Text style={{ color: pal.text }}>{note ? t[note] : t.signedIn}</Text>
        {note !== 'paid' && (
          <Pressable
            accessibilityRole="button"
            onPress={support}
            style={[hudStyles.button, { backgroundColor: pal.accentFill }]}
          >
            <Text style={[hudStyles.buttonText, hudStyles.whiteText]}>
              {t.support(TIP.amount)}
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
});
