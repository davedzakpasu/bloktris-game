import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { PlaceIcon, RotateIcon } from '../icons/icons';
import { PlaceIconFilled, RotateIconFilled } from '../icons/iconsFilled';
import { FlipIcon, FlipIconFilled } from '../icons/iconsFlip';
import { usePalette } from '../theme';
import { ControlButton } from './ControlButton';
import { HUD_COLORS, hudStyles } from './hudStyles';

/** Rotate / Flip / Pick & Place row under the board, with a hint line. */
export const PieceControls: React.FC<{
  hasPiece: boolean;
  canPlace: boolean;
  onRotate: () => void;
  onFlip: () => void;
  onPlace: () => void;
  /** How the hint says to point at a cell: 'click' (desktop) or 'tap'. */
  pointVerb: 'click' | 'tap';
  style?: StyleProp<ViewStyle>;
}> = ({ hasPiece, canPlace, onRotate, onFlip, onPlace, pointVerb, style }) => {
  const pal = usePalette();

  return (
    <View style={[hudStyles.center, style]}>
      <View style={hudStyles.row}>
        <ControlButton
          label="Rotate"
          onPress={onRotate}
          bg={pal.btnBg}
          activeBg={pal.accent}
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
          activeBg={pal.accent}
          textColor={pal.btnText}
          textColorActive={HUD_COLORS.white}
          Icon={FlipIcon}
          IconActive={FlipIconFilled}
          disabled={!hasPiece}
        />
        <ControlButton
          label="Pick & Place"
          onPress={onPlace}
          bg={pal.accent}
          activeBg={pal.accent}
          textColor={HUD_COLORS.white}
          textColorActive={HUD_COLORS.white}
          Icon={PlaceIcon}
          IconActive={PlaceIconFilled}
          disabled={!canPlace}
        />
      </View>
      <Text style={[styles.helperText, { color: pal.text }]}>
        {hasPiece
          ? canPlace
            ? `Rotate/Flip then press Pick & Place (or ${pointVerb} a legal cell).`
            : 'Rotate/Flip and hover a legal cell to enable Pick & Place.'
          : 'Pick a piece from the palette to begin.'}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  helperText: {
    marginTop: 6,
    opacity: 0.7,
    textAlign: 'center',
  },
});
