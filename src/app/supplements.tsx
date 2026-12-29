import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { tr } from '@/i18n';
import { dayKey, plural } from '@/lib/format';
import { newId } from '@/lib/id';
import { FREE_SUPPLEMENTS, supplementsFull, usePremium } from '@/lib/premium';
import { timeLabel } from '@/lib/schedule';
import { dueSupplements, isTaken, LOW_STOCK } from '@/lib/supplements';
import type { Supplement } from '@/lib/types';
import { toggleIntake, useStore } from '@/store/store';
import { Disc, Info } from '@/ui/blocks';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, GlossCard, ListRow, Meter, Page, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const hourText = (at: number) => timeLabel({ hour: new Date(at).getHours(), minute: new Date(at).getMinutes() });
const whenText = (s: Supplement) => (s.when.type === 'heure' ? tr('À {0}', timeLabel(s.when)) : tr('Juste après ta séance'));

export default function Supplements() {
  const c = useColors();
  const { locked } = usePremium();
  const today = dayKey(useNow(60000));
  const list = useStore((s) => s.supplements);
  const intakes = useStore((s) => s.intakes);
  const due = dueSupplements(list, intakes, today);
  const done = list.length - due.length;
  const open = (id: string) => router.push({ pathname: '/supplement/[id]', params: { id } });
  const low = list.filter((s) => s.stock !== null && s.stock <= LOW_STOCK);

  return (
    <Page>
      <Txt v="title">{tr('Tes compléments')}</Txt>
      <Txt c="muted">{tr('Tu choisis, je te rappelle.')}</Txt>
      {list.length ? (
        <>
          <GlossCard>
            <Txt v="heading" c="onGloss">{tr('{0} sur {1} aujourd’hui', done, list.length)}</Txt>
            <Meter ratio={done / list.length} color={c.goldFill} label={tr('Prises du jour')} />
            <Txt c="onGlossMuted">{due.length ? tr('Il reste : {0}.', due.map((s) => s.name).join(', ')) : tr('Tout est pris.')}</Txt>
          </GlossCard>
          <Card>
            {list.map((s) => {
              const taken = isTaken(intakes, s.id, today);
              const at = intakes.find((i) => i.supplementId === s.id && i.date === today)?.at;
              return (
                <ListRow
                  key={s.id} title={s.dose ? `${s.name}, ${s.dose}` : s.name} left={<Disc icon="pill" />} onPress={() => open(s.id)}
                  subtitle={taken && at ? tr('Pris à {0}', hourText(at)) : whenText(s)}
                  right={
                    <Pressable
                      accessibilityRole="checkbox" accessibilityState={{ checked: taken }} accessibilityLabel={tr('{0} pris', s.name)} hitSlop={6}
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
            <Info key={s.id} icon="timer" color="gold" title={s.stock ? tr('Il te reste {0} de {1}', plural(s.stock, 'dose'), s.name.toLowerCase()) : tr('{0} : le pot est vide', s.name)} text={tr('Touche sa ligne pour remettre le compteur à jour.')} />
          ))}
          {list.some((s) => s.when.type === 'apres-seance') ? (
            <Info icon="bolt" title={tr('Le rappel suit ta journée')} text={tr('« Après la séance » sonne quand tu termines vraiment, pas à une heure fixe.')} />
          ) : null}
        </>
      ) : (
        <Empty title={tr('Rien à te rappeler')} text={tr('Ajoute ce que tu prends déjà : nom, dose, moment. Je ne conseille aucun produit.')} />
      )}
      {supplementsFull(list.length, locked) ? (
        <>
          <Txt v="small" c="muted">{tr('Tu as tes {0} compléments gratuits. Supprimes-en un pour le remplacer, ou passe à l’illimité.', FREE_SUPPLEMENTS)}</Txt>
          <Button icon="star" label={tr('Compléments illimités avec Premium')} onPress={openPremium} />
        </>
      ) : <Button icon="plus" label={tr('Ajouter un complément')} onPress={() => open(newId())} />}
      <Info
        icon="shield" title={tr('Bon à savoir')}
        text={tr('En France, la limite pour la créatine en complément est de 3 g par jour. Évite de cumuler les produits, et parles-en à ton médecin ou ton pharmacien, surtout avec un traitement ou pendant une grossesse. Ta liste reste sur ce téléphone.')}
      />
    </Page>
  );
}
