import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';
import { ExerciseList } from '@/ui/exercise-list';

export default function Exercises() {
  const { top } = useSafeAreaInsets();
  return (
    <ExerciseList
      title={tr('Exercices')} top={top}
      onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
    />
  );
}
