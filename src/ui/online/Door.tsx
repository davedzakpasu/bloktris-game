import { APP_NAME } from '../../appInfo';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { cleanName, MAX_NAME } from '../../names';
import { CODE_LENGTH, readCode } from '../../online/protocol';
import { roomLink, type Problem } from '../../online/roomLink';
import { setSetting, useSettings } from '../../settings';
import { FONTS } from '../fonts';
import { LinkButton } from '../LinkButton';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';
import { Field } from './Field';

const PROBLEMS: Record<Problem, string> = {
  offline:
    'Can’t reach the game server. Check your connection, then try again.',
  'too-many':
    'Too many tries from your network. Wait a minute, then try again.',
  'no-room': 'That room doesn’t exist, or it has closed. Check the code.',
  full: 'That room is full.',
  started: 'The match in that room has already started.',
  'old-version': `Update ${APP_NAME} to play online.`,
  replaced: 'You opened this room in another place, so it closed here.',
};

/** Before a room: the player's name, then a new room or a friend's. */
export const Door: React.FC<{
  busy: boolean;
  problem?: Problem;
  /** The room an invitation leads to. */
  invited: string | null;
  /** Another room than the one of the invitation. */
  onOther: () => void;
}> = ({ busy, problem, invited, onOther }) => {
  const pal = usePalette();
  const { onlineName } = useSettings();
  const [typed, setTyped] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [badCode, setBadCode] = useState(false);

  const keepName = () => {
    const name = cleanName(typed ?? onlineName);
    if (name !== onlineName) setSetting('onlineName', name);
    return name;
  };
  const create = () => {
    setBadCode(false);
    void roomLink.create(keepName());
  };
  const join = () => {
    if (busy) return;
    const room = invited ?? readCode(code);
    setBadCode(!room);
    if (room) void roomLink.join(room, keepName());
  };

  const wrong = badCode
    ? `A room code has ${CODE_LENGTH} letters or digits.`
    : !busy && problem
      ? PROBLEMS[problem]
      : null;

  const said = (
    <View accessibilityLiveRegion="polite" style={!wrong && styles.silent}>
      {!!wrong && (
        <Text style={[styles.text, { color: pal.text }]}>{wrong}</Text>
      )}
    </View>
  );

  return (
    <>
      {!!invited && (
        <Text style={[styles.text, { color: pal.text }]}>
          You’re invited to room <Text style={styles.code}>{invited}</Text>.
        </Text>
      )}
      <View style={styles.group}>
        <Text style={[styles.label, { color: pal.quiet }]}>Your name</Text>
        <Field
          accessibilityLabel="Your name"
          autoCapitalize="words"
          maxLength={MAX_NAME}
          onChangeText={setTyped}
          onSubmitEditing={invited ? join : undefined}
          placeholder="Optional"
          returnKeyType={invited ? 'go' : 'done'}
          value={typed ?? onlineName}
        />
      </View>
      <View style={styles.row}>
        <TileButton
          primary
          disabled={busy}
          label={
            busy ? 'One moment…' : invited ? 'Join the room' : 'Create a room'
          }
          onPress={invited ? join : create}
        />
      </View>
      {invited ? (
        <>
          {said}
          <LinkButton label="Go to another room" onPress={onOther} />
        </>
      ) : (
        <View
          style={[styles.group, styles.friend, { borderTopColor: pal.grid }]}
        >
          <Text style={[styles.label, { color: pal.quiet }]}>
            Or join a friend’s room
          </Text>
          <View style={styles.row}>
            <Field
              accessibilityLabel="Room code"
              autoCapitalize="characters"
              // Room for the spaces a pasted code may come with.
              maxLength={CODE_LENGTH + 4}
              onChangeText={(text) => {
                setCode(text.toUpperCase());
                setBadCode(false);
              }}
              onSubmitEditing={join}
              placeholder="Room code"
              returnKeyType="go"
              style={styles.codeField}
              value={code}
            />
            <TileButton disabled={busy} label="Join" onPress={join} />
          </View>
        </View>
      )}
      {!invited && said}
    </>
  );
};

const styles = StyleSheet.create({
  code: { fontFamily: FONTS.heading, letterSpacing: 1 },
  codeField: { flex: 1.6 },
  friend: { borderTopWidth: 1, paddingTop: 14 },
  group: { gap: 8 },
  label: { fontSize: 15, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10 },
  // Takes back the gap above it.
  silent: { marginTop: -16 },
  text: { fontSize: 15, lineHeight: 21 },
});
