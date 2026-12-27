import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { ICON_PATHS } from './icon-paths';

export type IconName = keyof typeof ICON_PATHS;

export const Icon = ({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) => (
  <Svg viewBox="0 0 256 256" width={size} height={size}>
    <Path d={ICON_PATHS[name]} fill={color} />
  </Svg>
);
