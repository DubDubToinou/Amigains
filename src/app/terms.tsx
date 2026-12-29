import { View } from 'react-native';

import { TERMS } from '@/data/terms';
import { useLanguage } from '@/i18n';
import { Page, Txt } from '@/ui/kit';
import { PrivacyLink } from '@/ui/privacy';

export default function TermsScreen() {
  const t = TERMS[useLanguage()];
  return (
    <Page>
      <Txt v="title">{t.title}</Txt>
      <Txt v="small" c="muted">{t.updated}</Txt>
      <Txt>{t.intro}</Txt>
      {t.sections.map((s) => (
        <View key={s.title} style={{ gap: 6 }}>
          <Txt v="heading">{s.title}</Txt>
          {s.text.map((x) => <Txt key={x}>{x}</Txt>)}
          {s.list?.map((x) => <Txt key={x}>{`•  ${x}`}</Txt>)}
        </View>
      ))}
      <PrivacyLink />
    </Page>
  );
}
