import { Tabs } from 'expo-router';

import { Icon, type IconName } from '@/ui/icons';
import { useColors } from '@/ui/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Accueil', icon: 'home' },
  { name: 'exercises', title: 'Exercices', icon: 'exercises' },
  { name: 'goals', title: 'Objectifs', icon: 'goals' },
  { name: 'community', title: 'Communauté', icon: 'community' },
  { name: 'profile', title: 'Profil', icon: 'profile' },
];

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.primary, tabBarInactiveTintColor: c.muted }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name} name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <Icon name={t.icon} size={24} color={color} /> }}
        />
      ))}
    </Tabs>
  );
}
