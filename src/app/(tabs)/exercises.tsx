import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseList } from '@/ui/exercise-list';

export default function Exercises() {
  const { top } = useSafeAreaInsets();
  return (
    <ExerciseList
      title="Exercices" top={top}
      onPress={(e) => router.push({ pathname: '/exercise/[id]', params: { id: e.id } })}
    />
  );
}
