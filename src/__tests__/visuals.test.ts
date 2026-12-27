import { EXERCISES } from '@/data/catalog';
import { PROGRAMS } from '@/data/programs';
import { muscleImage, posesOf } from '@/data/visuals';

test('presque tous les exercices ont une image, et les programmes sont dessinés', () => {
  const without = EXERCISES.filter((e) => !posesOf(e.id) && !muscleImage(e.muscle));
  expect(new Set(without.map((e) => e.muscle))).toEqual(new Set(['cardio', 'cou']));
  expect(EXERCISES.filter((e) => posesOf(e.id)).length).toBeGreaterThan(380);
  const ids = [...new Set(PROGRAMS.flatMap((p) => p.exerciseIds))];
  expect(ids.filter((id) => !posesOf(id))).toEqual(['200', '203', '3561']);
});
