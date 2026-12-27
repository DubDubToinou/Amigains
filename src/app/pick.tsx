import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';
import { plural } from '@/lib/format';
import { addExercises } from '@/store/store';
import { addToDraft } from '@/store/draft';
import { ExerciseList } from '@/ui/exercise-list';
import { Button } from '@/ui/kit';
import { useColors } from '@/ui/theme';

/** Choix d'exercices, pour la séance en cours ou pour le programme en cours d'édition. */
export default function Pick() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const { to } = useLocalSearchParams<{ to?: string }>();
  const [ids, setIds] = useState<string[]>([]);
  return (
    <View style={{ flex: 1 }}>
      <ExerciseList
        selected={ids}
        onPress={(e) => setIds(ids.includes(e.id) ? ids.filter((i) => i !== e.id) : [...ids, e.id])}
      />
      <View style={{ padding: 16, paddingBottom: bottom + 16, backgroundColor: c.surface }}>
        <Button
          label={ids.length ? tr('Ajouter {0}', plural(ids.length, 'exercice')) : tr('Choisis au moins un exercice')}
          disabled={!ids.length}
          onPress={() => {
            if (to === 'routine') addToDraft(ids);
            else addExercises(ids);
            router.back();
          }}
        />
      </View>
    </View>
  );
}
