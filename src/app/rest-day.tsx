import { Pressable } from 'react-native';

import { localized, tr } from '@/i18n';
import { dayKey, daysBetween, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import type { RestKind } from '@/lib/types';
import { weekStart } from '@/lib/workout';
import { logRest, useStore } from '@/store/store';
import { Disc, Info } from '@/ui/blocks';
import { useCoinGains } from '@/ui/coin-burst';
import { Coins } from '@/ui/game';
import { useNow } from '@/ui/hooks';
import { Icon, type IconName } from '@/ui/icons';
import { GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const KINDS: { value: RestKind; icon: IconName; title: string; text: string }[] = localized([
  { value: 'marche', icon: 'walk', title: 'J’ai marché', text: 'Trente minutes ou plus, à ton allure' },
  { value: 'etirement', icon: 'stretch', title: 'J’ai fait des étirements', text: 'Dix minutes suffisent' },
  { value: 'sommeil', icon: 'moon', title: 'J’ai bien dormi', text: 'Sept heures ou plus la nuit dernière' },
], ['title', 'text']);

export default dailyScreen(RestDayScreen);

function RestDayScreen() {
  useCoinGains();
  const c = useColors();
  const today = dayKey(useNow(60000));
  const workouts = useStore((s) => s.workouts);
  const rests = useStore((s) => s.rests);
  const trained = workouts.some((w) => dayKey(w.startedAt) === today);
  const mine = rests.find((r) => r.date === today);
  const monday = dayKey(weekStart(new Date().setHours(12)));
  const count = rests.filter((r) => daysBetween(monday, r.date) >= 0).length;

  return (
    <Page>
      <Txt v="title">{tr('Jour de repos')}</Txt>
      <Txt c="muted">{tr('C’est au repos que le muscle se construit. Ça fait partie du plan.')}</Txt>
      <GlossCard>
        <Txt v="heading" c="onGloss">
          {trained ? tr('Tu t’es déjà entraîné aujourd’hui') : mine ? tr('Repos noté, bien joué') : tr('Qu’as-tu fait pour toi ?')}
        </Txt>
        <Txt c="onGlossMuted">
          {trained ? tr('Le repos rapporte les jours sans séance. Profite de ta soirée.')
            : tr('{0} de repos récompensé{1} sur {2} cette semaine.', plural(Math.min(count, REWARDS.maxRests), 'jour'), count >= 2 ? 's' : '', REWARDS.maxRests)}
        </Txt>
      </GlossCard>
      {KINDS.map((k) => (
        <Pressable
          key={k.value} accessibilityRole="radio" disabled={trained} accessibilityState={{ checked: mine?.kind === k.value, disabled: trained }}
          onPress={() => logRest(k.value)}
          style={{ borderRadius: 14, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: c.surface, opacity: trained ? 0.5 : 1, borderWidth: 2, borderColor: mine?.kind === k.value ? c.accent : 'transparent' }}>
          <ListRow
            title={k.title} subtitle={k.text} left={<Disc icon={k.icon} />}
            right={mine?.kind === k.value ? <Icon name="check" color={c.accent} /> : <Row><Coins n={REWARDS.coins.rest} /></Row>}
          />
        </Pressable>
      ))}
      <Info icon="shield" title={tr('Pas de course aux jetons')} text={tr('Un seul geste compte par jour, et trois jours par semaine au plus. Se reposer davantage reste une bonne idée.')} />
    </Page>
  );
}
