import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { dayKey, plural } from '@/lib/format';
import { newId } from '@/lib/id';
import { dueSupplements, isTaken, LOW_STOCK } from '@/lib/supplements';
import type { Supplement } from '@/lib/types';
import { toggleIntake, useStore } from '@/store/store';
import { Disc, Info } from '@/ui/blocks';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, GlossCard, ListRow, Meter, Page, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const pad = (n: number) => String(n).padStart(2, '0');
const hourText = (at: number) => `${new Date(at).getHours()} h ${pad(new Date(at).getMinutes())}`;
const whenText = (s: Supplement) => (s.when.type === 'heure' ? `À ${s.when.hour} h ${pad(s.when.minute)}` : 'Juste après ta séance');

export default dailyScreen(Supplements);

function Supplements() {
  const c = useColors();
  const today = dayKey(useNow(60000));
  const list = useStore((s) => s.supplements);
  const intakes = useStore((s) => s.intakes);
  const due = dueSupplements(list, intakes, today);
  const done = list.length - due.length;
  const open = (id: string) => router.push({ pathname: '/supplement/[id]', params: { id } });
  const low = list.filter((s) => s.stock !== null && s.stock <= LOW_STOCK);

  return (
    <Page>
      <Txt v="title">Tes compléments</Txt>
      <Txt c="muted">Tu choisis, je te rappelle.</Txt>
      {list.length ? (
        <>
          <GlossCard>
            <Txt v="heading" c="onGloss">{done} sur {list.length} aujourd’hui</Txt>
            <Meter ratio={done / list.length} color={c.goldFill} label="Prises du jour" />
            <Txt c="onGlossMuted">{due.length ? `Il reste : ${due.map((s) => s.name).join(', ')}.` : 'Tout est pris.'}</Txt>
          </GlossCard>
          <Card>
            {list.map((s) => {
              const taken = isTaken(intakes, s.id, today);
              const at = intakes.find((i) => i.supplementId === s.id && i.date === today)?.at;
              return (
                <ListRow
                  key={s.id} title={s.dose ? `${s.name}, ${s.dose}` : s.name} left={<Disc icon="pill" />} onPress={() => open(s.id)}
                  subtitle={taken && at ? `Pris à ${hourText(at)}` : whenText(s)}
                  right={
                    <Pressable
                      accessibilityRole="checkbox" accessibilityState={{ checked: taken }} accessibilityLabel={`${s.name} pris`} hitSlop={6}
                      onPress={() => toggleIntake(s.id)}
                      style={{
                        width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center',
                        backgroundColor: taken ? c.accent : 'transparent', borderWidth: taken ? 0 : 3, borderColor: c.line,
                      }}>
                      {taken ? <Icon name="check" size={22} color={c.onAccent} /> : null}
                    </Pressable>
                  }
                />
              );
            })}
          </Card>
          {low.map((s) => (
            <Info key={s.id} icon="timer" color="gold" title={s.stock ? `Il te reste ${plural(s.stock, 'dose')} de ${s.name.toLowerCase()}` : `${s.name} : le pot est vide`} text="Touche sa ligne pour remettre le compteur à jour." />
          ))}
          {list.some((s) => s.when.type === 'apres-seance') ? (
            <Info icon="bolt" title="Le rappel suit ta journée" text="« Après la séance » sonne quand tu termines vraiment, pas à une heure fixe." />
          ) : null}
        </>
      ) : (
        <Empty title="Rien à te rappeler" text="Ajoute ce que tu prends déjà : nom, dose, moment. Je ne conseille aucun produit." />
      )}
      <Button icon="plus" label="Ajouter un complément" onPress={() => open(newId())} />
      <Info
        icon="shield" title="Bon à savoir"
        text="En France, la limite pour la créatine en complément est de 3 g par jour. Évite de cumuler les produits, et parles-en à ton médecin ou ton pharmacien, surtout avec un traitement ou pendant une grossesse. Ta liste reste sur ce téléphone."
      />
    </Page>
  );
}
