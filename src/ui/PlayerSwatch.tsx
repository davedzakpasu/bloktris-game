import React from 'react';
import { View } from 'react-native';
import Svg from 'react-native-svg';
import type { PlayerId } from '../types';
import { PieceTiles } from './PieceTiles';

const ONE = [{ x: 0, y: 0 }];
const NONE: typeof ONE = [];

/** One tile in a player's colour, with their mark. */
export const PlayerSwatch: React.FC<{ player: PlayerId; size: number }> = ({
  player,
  size,
}) => (
  <View aria-hidden>
    <Svg width={size} height={size}>
      <PieceTiles cells={ONE} edges={NONE} cell={size} player={player} />
    </Svg>
  </View>
);
