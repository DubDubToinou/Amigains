import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { localized } from '@/i18n';
import { Icon, type IconName } from '@/ui/icons';
import { FONT, useColors } from '@/ui/theme';

const TABS: { name: string; title: string; icon: IconName }[] = localized([
  { name: 'index', title: 'Accueil', icon: 'home' },
  { name: 'exercises', title: 'Exercices', icon: 'exercises' },
  { name: 'stats', title: 'Stats', icon: 'stats' },
  { name: 'goals', title: 'Objectifs', icon: 'goals' },
  { name: 'community', title: 'Communauté', icon: 'community' },
], ['title']);

export default function TabsLayout() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false, tabBarActiveTintColor: c.accent, tabBarInactiveTintColor: c.muted,
        tabBarStyle: { height: 58 + inset.bottom },
        tabBarLabelStyle: { fontFamily: FONT.strong, fontSize: 11, lineHeight: 15 },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name} name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={24} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}
