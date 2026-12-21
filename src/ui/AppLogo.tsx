import React from 'react';
import { Image, ImageStyle } from 'react-native';

/** The square app logo (assets/logo.png is 1024×1024). */
export const AppLogo: React.FC<{ size?: number; style?: ImageStyle }> = ({
  size = 120,
  style,
}) => {
  return (
    <Image
      resizeMode="contain"
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles assets via require()
      source={require('../../assets/logo.png')}
      accessibilityLabel="Bloktris"
      style={[{ width: size, height: size }, style]}
    />
  );
};
