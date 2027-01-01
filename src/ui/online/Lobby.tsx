import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStrings } from '../../i18n';
import { inviteUrl } from '../../online/invite';
import { MIN_PEOPLE } from '../../online/protocol';
import { roomLink, type RoomView } from '../../online/roomLink';
import { getSettings } from '../../settings';
import { useShare } from '../../share';
import { shownName } from '../colors';
import { FONTS } from '../fonts';
import { BotIcon, ShareIcon } from '../icons/icons';
import { LevelPicker } from '../LevelPicker';
import { Said } from '../Said';
import { usePalette } from '../theme';
import { TileButton } from '../TileButton';

/** In a room, before the match: who is there, and how to get others in. */
export const Lobby: React.FC<{
  room: Extract<RoomView, { at: 'room' }>;
}> = ({ room }) => {
  const pal = usePalette();
  const words = useStrings();
  const t = words.lobby;
  const { said, share } = useShare();
  const { code, seat: mine, seats, host, tookOverFrom, connected } = room;

  const here = seats.filter((s) => s?.connected).length;
  const enough = here >= MIN_PEOPLE;
  const hosting = host === mine;
  const became =
    tookOverFrom &&
    (seats[tookOverFrom.seat] ? t.hostAway : t.hostLeft)(
      shownName(tookOverFrom.name),
    );
  const status = !connected
    ? words.lostConnection
    : !enough
      ? [became, t.needMore].filter(Boolean).join(' ')
      : became
        ? `${became} ${t.whenReady}`
        : hosting
          ? here < seats.length
            ? t.startOrWait
            : t.everyone
          : host === null || !seats[host]
            ? t.waitingForHost
            : t.waitingFor(shownName(seats[host].name));

  return (
    <>
      <View style={styles.door}>
        <View style={styles.codeBox}>
          <Text style={[styles.label, { color: pal.quiet }]}>
            {words.door.code}
          </Text>
          <Text
            accessibilityLabel={t.spokenCode([...code].join(' '))}
            numberOfLines={1}
            selectable
            style={[styles.code, { color: pal.text }]}
          >
            {code}
          </Text>
        </View>
        <View style={styles.invite}>
          <Said words={said} />
          <TileButton
            primary={!enough}
            label={t.invite}
            icon={(color) => <ShareIcon size={20} color={color} />}
            onPress={() => void share(t.inviteText(code), inviteUrl(code))}
          />
        </View>
      </View>

      <View role="list" style={styles.seats}>
        {seats.map((guest, seat) => {
          const notes = [
            seat === mine && words.you,
            seat === host && t.host,
            guest && !guest.connected && t.away,
          ].filter(Boolean);
          const away = !guest?.connected;
          return (
            <View
              key={seat}
              role="listitem"
              style={[
                styles.seat,
                { backgroundColor: guest ? pal.tile : pal.groove },
              ]}
            >
              <View aria-hidden style={styles.mark}>
                {guest ? (
                  <Text style={[styles.number, { color: pal.quiet }]}>
                    {seat + 1}
                  </Text>
                ) : (
                  <BotIcon size={22} color={pal.tileOffText} />
                )}
              </View>
              <Text
                numberOfLines={1}
                style={[
                  guest ? styles.name : styles.free,
                  { color: away ? pal.quiet : pal.text },
                ]}
              >
                {guest ? shownName(guest.name) : t.free}
              </Text>
              <Text style={[styles.label, { color: pal.quiet }]}>
                {notes.join(', ')}
              </Text>
            </View>
          );
        })}
      </View>

      {hosting && here < seats.length && <LevelPicker />}
      <Text
        accessibilityLiveRegion="polite"
        style={[styles.text, { color: pal.quiet }]}
      >
        {status}
      </Text>
      {hosting && enough && (
        <View style={styles.row}>
          <TileButton
            primary
            disabled={!connected}
            label={t.start}
            onPress={() => roomLink.start(getSettings().botLevel)}
          />
        </View>
      )}
    </>
  );
};

const styles = StyleSheet.create({
  code: {
    fontFamily: FONTS.display,
    fontSize: 30,
    letterSpacing: 3,
    lineHeight: 38,
  },
  codeBox: { flexGrow: 1 },
  // On the narrowest phones the button goes under the code.
  door: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  free: { flex: 1, fontSize: 15, lineHeight: 22 },
  invite: { flexDirection: 'row', width: 124 },
  label: { fontSize: 14, lineHeight: 20 },
  mark: { alignItems: 'center', width: 24 },
  name: { flex: 1, fontFamily: FONTS.heading, fontSize: 16, lineHeight: 22 },
  number: { fontFamily: FONTS.heading, fontSize: 16 },
  row: { flexDirection: 'row' },
  seat: {
    alignItems: 'center',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
    minHeight: 44,
    paddingHorizontal: 12,
  },
  seats: { gap: 6 },
  text: { fontSize: 15, lineHeight: 21 },
});
