import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/ui/icons';
import { FONT, useColors } from '@/ui/theme';

const TABS: { name: string; title: string; icon: IconName; on: IconName }[] = [
  { name: 'index', title: 'Accueil', icon: 'home', on: 'homeOn' },
  { name: 'exercises', title: 'Exercices', icon: 'exercises', on: 'exercisesOn' },
  { name: 'stats', title: 'Stats', icon: 'stats', on: 'statsOn' },
  { name: 'goals', title: 'Objectifs', icon: 'goals', on: 'goalsOn' },
  { name: 'community', title: 'Communauté', icon: 'community', on: 'communityOn' },
];

export default function TabsLayout() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false, tabBarActiveTintColor: c.text, tabBarInactiveTintColor: c.muted,
        tabBarStyle: { height: 58 + inset.bottom },
        tabBarLabelStyle: { fontFamily: FONT.strong, fontSize: 11, lineHeight: 15 },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name} name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color, focused }) => <Icon name={focused ? t.on : t.icon} size={24} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}
