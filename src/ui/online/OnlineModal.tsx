import React, { useEffect, useState } from 'react';
import {
  forgetInvitation,
  leftRoom,
  showInAddress,
  useInvitation,
} from '../../online/invite';
import { roomLink } from '../../online/roomLink';
import { loadSeat } from '../../online/savedSeat';
import { getSettings } from '../../settings';
import { ConfirmModal } from '../hud/ConfirmModal';
import { InfoModal } from '../InfoModal';
import { Door } from './Door';
import { Lobby } from './Lobby';
import { useRoom, useWakeRoom } from './useRoom';

/**
 * Playing online: the door, where a room is opened or joined, then the lobby.
 * Leaving the lobby asks first, as friends may be on their way to the room; a
 * tap outside does nothing there.
 */
export const OnlineModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const view = useRoom();
  useWakeRoom(open);
  const [asking, setAsking] = useState(false);
  const invited = useInvitation();
  const code = view.at === 'room' ? view.code : null;

  // After a reload, straight back to the seat: nothing to ask again.
  useEffect(() => {
    if (!open || !invited || roomLink.getView().at === 'room') return;
    let gone = false;
    void loadSeat().then((seat) => {
      if (!gone && seat?.code === invited)
        void roomLink.join(invited, getSettings().onlineName);
    });
    return () => {
      gone = true;
    };
  }, [open, invited]);

  useEffect(() => {
    if (code) showInAddress(code);
  }, [code]);

  const toOtherRoom = () => {
    forgetInvitation();
    showInAddress(null);
  };
  const close = () => {
    setAsking(false);
    roomLink.leave();
    toOtherRoom();
    onClose();
  };

  // A link to another room, tapped while in this one.
  if (code && invited && invited !== code)
    return (
      <ConfirmModal
        open={open}
        title="Change rooms?"
        message={`You’re invited to room ${invited}. Your seat in room ${code} becomes free.`}
        cancelLabel="Stay"
        confirmLabel="Change"
        onCancel={forgetInvitation}
        onConfirm={() => {
          setAsking(false);
          roomLink.leave();
          leftRoom(code);
        }}
      />
    );

  // The question takes the lobby's place; it goes if the room closes.
  if (code && asking)
    return (
      <ConfirmModal
        open={open}
        title="Leave the room?"
        message={`Your seat becomes free. The code to come back is ${code}.`}
        cancelLabel="Stay"
        confirmLabel="Leave"
        onCancel={() => setAsking(false)}
        onConfirm={close}
      />
    );

  return (
    <InfoModal
      open={open}
      title={code ? 'Your room' : 'Play online'}
      closeLabel={code ? 'Leave the room' : undefined}
      closeOutside={!code}
      onClose={code ? () => setAsking(true) : close}
      maxWidth={380}
    >
      {view.at === 'room' ? (
        <Lobby room={view} />
      ) : (
        <Door
          busy={view.busy}
          problem={view.problem}
          invited={invited}
          onOther={toOtherRoom}
        />
      )}
    </InfoModal>
  );
};
