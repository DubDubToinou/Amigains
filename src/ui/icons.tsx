import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue } from 'react-native';

type Name = Exclude<SymbolViewProps['name'], string>;
const both = (ios: Name['ios'], android: Name['android']): Name => ({ ios, android, web: android });

const ICONS = {
  home: both('house.fill', 'home'),
  exercises: both('dumbbell.fill', 'fitness_center'),
  stats: both('chart.bar.fill', 'bar_chart'),
  goals: both('target', 'target'),
  community: both('person.2.fill', 'group'),
  invite: both('person.badge.plus', 'person_add'),
  profile: both('person.crop.circle.fill', 'account_circle'),
  flame: both('flame.fill', 'local_fire_department'),
  coin: both('circle.circle.fill', 'toll'),
  bolt: both('bolt.fill', 'bolt'),
  check: both('checkmark', 'check'),
  plus: both('plus', 'add'),
  close: both('xmark', 'close'),
  trash: both('trash', 'delete'),
  up: both('chevron.up', 'keyboard_arrow_up'),
  down: both('chevron.down', 'keyboard_arrow_down'),
  next: both('chevron.right', 'chevron_right'),
  search: both('magnifyingglass', 'search'),
  star: both('star', 'star'),
  starOn: both('star.fill', 'star'),
  timer: both('timer', 'timer'),
  play: both('play.fill', 'play_arrow'),
  stop: both('stop.fill', 'stop'),
  heart: both('heart', 'favorite'),
  heartOn: both('heart.fill', 'favorite'),
  comment: both('bubble.left', 'chat_bubble'),
  more: both('ellipsis', 'more_horiz'),
  settings: both('gearshape.fill', 'settings'),
  trophy: both('trophy.fill', 'trophy'),
  medal: both('medal.fill', 'military_tech'),
  video: both('play.rectangle', 'smart_display'),
  lock: both('lock.fill', 'lock'),
  swap: both('arrow.left.arrow.right', 'swap_horiz'),
  flag: both('flag.fill', 'flag'),
  shield: both('shield.fill', 'shield'),
  moon: both('moon.fill', 'bedtime'),
  walk: both('figure.walk', 'directions_walk'),
  stretch: both('figure.flexibility', 'self_improvement'),
  pause: both('pause.fill', 'pause'),
  camera: both('camera.fill', 'photo_camera'),
  image: both('photo.fill', 'image'),
  share: both('square.and.arrow.up', 'share'),
  meal: both('fork.knife', 'restaurant'),
  pill: both('pills.fill', 'pill'),
  barcode: both('barcode.viewfinder', 'barcode_scanner'),
  trend: both('chart.line.uptrend.xyaxis', 'trending_up'),
  bag: both('bag.fill', 'shopping_bag'),
  bulb: both('lightbulb.fill', 'lightbulb'),
  watch: both('applewatch', 'watch'),
  mountain: both('mountain.2.fill', 'landscape'),
  pin: both('mappin.and.ellipse', 'location_on'),
  calendar: both('calendar', 'calendar_month'),
  shuffle: both('shuffle', 'shuffle'),
  film: both('film', 'movie'),
} satisfies Record<string, Name>;

export type IconName = keyof typeof ICONS;

export const Icon = ({ name, size = 22, color }: { name: IconName; size?: number; color: ColorValue }) => (
  <SymbolView name={ICONS[name]} size={size} tintColor={color} style={{ width: size, height: size }} />
);
