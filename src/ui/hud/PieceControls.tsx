import React from 'react';
import {
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { PlaceIcon, RotateIcon } from '../icons/icons';
import { PlaceIconFilled, RotateIconFilled } from '../icons/iconsFilled';
import { FlipIcon, FlipIconFilled } from '../icons/iconsFlip';
import { usePalette } from '../theme';
import { ControlButton } from './ControlButton';
import { HUD_COLORS, hudStyles } from './hudStyles';

/** Rotate / Flip / Place row under the board, with a hint line and Cancel. */
export const PieceControls: React.FC<{
  hasPiece: boolean;
  canPlace: boolean;
  onRotate: () => void;
  onFlip: () => void;
  onPlace: () => void;
  onCancel: () => void;
  /** How the hint says to point at a cell: 'Click' (desktop) or 'Tap'. */
  pointVerb: 'Click' | 'Tap';
  /** Stack the buttons, for the narrow column beside a collapsed palette. */
  vertical?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({
  hasPiece,
  canPlace,
  onRotate,
  onFlip,
  onPlace,
  onCancel,
  pointVerb,
  vertical = false,
  style,
}) => {
  const pal = usePalette();
  const hint = !hasPiece
    ? vertical
      ? 'Open the pieces to pick one.'
      : 'Pick a piece from the palette to begin.'
    : canPlace
      ? `${pointVerb} the piece or press Place to put it down.`
      : pointVerb === 'Click'
        ? 'Move it onto a dot: it must touch your pieces only at corners.'
        : 'Tap or drag it onto a dot.';

  return (
    <View style={[hudStyles.center, style]}>
      <View style={vertical ? styles.column : hudStyles.row}>
        <ControlButton
          label="Rotate"
          onPress={onRotate}
          bg={pal.btnBg}
          activeBg={pal.accentFill}
          textColor={pal.btnText}
          textColorActive={HUD_COLORS.white}
          Icon={RotateIcon}
          IconActive={RotateIconFilled}
          disabled={!hasPiece}
        />
        <ControlButton
          label="Flip"
          onPress={onFlip}
          bg={pal.btnBg}
          activeBg={pal.accentFill}
          textColor={pal.btnText}
          textColorActive={HUD_COLORS.white}
          Icon={FlipIcon}
          IconActive={FlipIconFilled}
          disabled={!hasPiece}
        />
        <ControlButton
          label="Place"
          onPress={onPlace}
          bg={pal.accentFill}
          activeBg={pal.accentFill}
          textColor={HUD_COLORS.white}
          textColorActive={HUD_COLORS.white}
          Icon={PlaceIcon}
          IconActive={PlaceIconFilled}
          disabled={!canPlace}
        />
      </View>
      <View style={styles.hintRow}>
        <Text style={[styles.helperText, { color: pal.text }]}>{hint}</Text>
        {hasPiece && (
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel="Cancel: put the piece back"
            hitSlop={8}
          >
            <Text style={[styles.cancel, { color: pal.accentText }]}>
              Cancel
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  cancel: {
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  column: { alignSelf: 'stretch', gap: 8 },
  helperText: {
    opacity: 0.7,
    textAlign: 'center',
  },
  hintRow: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    marginTop: 8,
    minHeight: 20,
  },
});
