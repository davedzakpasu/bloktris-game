import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Rect } from 'react-native-svg';
import { APP_VERSION } from '../appInfo';
import { shadow } from '../helpers/shadow';
import { FONTS } from './fonts';
import { HomeIcon, InfoIcon, SettingsIcon } from './icons/icons';
import { usePalette } from './theme';

/**
 * A small mark for the top bar: four blocks in the player colours, each in
 * its own starting corner (blue top-left, yellow top-right, red
 * bottom-right, green bottom-left), echoing the logo.
 */
const BrandMark: React.FC = () => {
  const pal = usePalette();
  const s = 10; // block size
  const g = 2; // gap
  const blocks: [number, number, number][] = [
    [0, 0, 0],
    [1, 1, 0],
    [2, 1, 1],
    [3, 0, 1],
  ];
  return (
    <Svg width={s * 2 + g} height={s * 2 + g} style={styles.mark}>
      {blocks.map(([id, x, y]) => (
        <Rect
          key={id}
          x={x * (s + g)}
          y={y * (s + g)}
          width={s}
          height={s}
          rx={2}
          fill={pal.player[id].fill}
        />
      ))}
    </Svg>
  );
};

export const TOPBAR_H = 48;

/** A round icon button: a 36 px disc in a 44 px touch target. */
const BarButton: React.FC<{
  label: string;
  onPress?: () => void;
  children: React.ReactNode;
}> = ({ label, onPress, children }) => {
  const pal = usePalette();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View
        style={[
          styles.disc,
          { backgroundColor: pal.btnBg, borderColor: pal.btnBorder },
        ]}
      >
        {children}
      </View>
    </Pressable>
  );
};

interface TopBarProps {
  onSettingsPress?: () => void;
  onHelpPress?: () => void;
  /** Leave the match for the home screen. */
  onLeavePress?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onSettingsPress,
  onHelpPress,
  onLeavePress,
}) => {
  const pal = usePalette();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: pal.card,
          borderBottomColor: pal.grid,
          top: insets.top,
          ...shadow(8),
        },
      ]}
      accessibilityRole="header"
    >
      <View style={styles.brand}>
        <BrandMark />
        <View>
          <Text
            accessibilityLabel="Bloktris"
            style={[styles.logoText, { color: pal.text }]}
          >
            BLOKTRIS
          </Text>
          <Text style={[styles.version, { color: pal.text }]}>
            v{APP_VERSION}
          </Text>
        </View>
      </View>

      <View style={styles.buttons}>
        <BarButton label="Settings" onPress={onSettingsPress}>
          <SettingsIcon size={20} color={pal.btnText} />
        </BarButton>
        <BarButton label="Help" onPress={onHelpPress}>
          <InfoIcon size={20} color={pal.btnText} />
        </BarButton>
        <BarButton label="Leave game" onPress={onLeavePress}>
          <HomeIcon size={20} color={pal.btnText} />
        </BarButton>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },
  button: {
    alignItems: 'center',
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  buttons: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  container: {
    alignItems: 'center',
    borderBottomWidth: 1,
    borderRadius: 30,
    flexDirection: 'row',
    height: TOPBAR_H,
    justifyContent: 'space-between',
    left: 0,
    margin: 8,
    paddingLeft: 16,
    paddingRight: 6,
    pointerEvents: 'box-none',
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 50,
  },
  disc: {
    alignItems: 'center',
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  logoText: {
    fontFamily: FONTS.display,
    fontSize: 18,
    letterSpacing: 0.5,
    lineHeight: 20,
  },
  mark: { flexShrink: 0 },
  pressed: { opacity: 0.7 },
  version: { fontSize: 11, lineHeight: 13, opacity: 0.65 },
});
