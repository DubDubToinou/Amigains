import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { tr } from '@/i18n';
import { parseNum } from '@/lib/format';
import { askPermission } from '@/lib/notify';
import { supplementsFull, usePremium } from '@/lib/premium';
import { deleteSupplement, getState, saveSupplement } from '@/store/store';
import { Choice } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { Button, Card, Field, Page, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';

/** Lit « 8:05 », « 8h05 » ou « 8 ». */
function parseTime(text: string) {
  const m = text.trim().match(/^(\d{1,2})(?:\s*[:h]\s*(\d{2})?)?$/i);
  const [hour, minute] = [Number(m?.[1]), Number(m?.[2] ?? 0)];
  return m && hour < 24 && minute < 60 ? { hour, minute } : null;
}

export default function SupplementEdit() {
  const { locked } = usePremium();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [old] = useState(() => getState().supplements.find((s) => s.id === id));
  const [name, setName] = useState(old?.name ?? '');
  const [dose, setDose] = useState(old?.dose ?? '');
  const [type, setType] = useState<'heure' | 'apres-seance'>(old?.when.type ?? 'heure');
  const [time, setTime] = useState(old?.when.type === 'heure' ? `${old.when.hour}:${String(old.when.minute).padStart(2, '0')}` : '8:00');
  const [stock, setStock] = useState(old?.stock == null ? '' : String(old.stock));

  const grams = Number(dose.replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)\s*g\b/i)?.[1] ?? 0);
  const creatine = /cr[ée]atine/i.test(name) && grams > 3;

  const save = async () => {
    if (!old && supplementsFull(getState().supplements.length, locked)) return openPremium();
    const at = parseTime(time);
    if (!name.trim()) return notice(tr('Nom manquant'), tr('Écris le nom de ton complément.'));
    if (type === 'heure' && !at) return notice(tr('Heure non reconnue'), tr('Écris-la sous la forme 8:30.'));
    const left = parseNum(stock);
    saveSupplement({
      id, name: name.trim(), dose: dose.trim(), when: type === 'heure' ? { type, ...at! } : { type }, stock: left === null ? null : Math.round(left),
    });
    router.back();
    if (Platform.OS !== 'web' && !(await askPermission()))
      notice(tr('Notifications désactivées'), tr('Ton complément est noté, mais je ne pourrai pas te le rappeler. Autorise les notifications dans les réglages du téléphone.'));
  };

  return (
    <Page>
      <Field label={tr('Nom')} placeholder={tr('Vitamine D')} value={name} onChangeText={setName} maxLength={40} />
      <Field label={tr('Dose (facultatif)')} placeholder={tr('Celle de l’étiquette ou de ton médecin')} value={dose} onChangeText={setDose} maxLength={40} />
      {creatine ? <Txt c="danger">{tr('En France, la limite pour la créatine en complément est de 3 g par jour.')}</Txt> : null}
      <Card>
        <Choice
          label={tr('Quand ?')} value={type} onChange={setType}
          options={[{ value: 'heure', label: tr('À heure fixe') }, { value: 'apres-seance', label: tr('Après la séance') }]}
        />
        {type === 'heure' ? <Field label={tr('Heure')} placeholder="8:30" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} /> : null}
      </Card>
      <Field label={tr('Doses restantes dans le pot (facultatif)')} keyboardType="number-pad" value={stock} onChangeText={setStock} maxLength={4} hint={tr('Je te préviens une semaine avant la fin.')} />
      <Button label={tr('Enregistrer')} onPress={save} />
      {old ? (
        <Button
          kind="danger" icon="trash" label={tr('Supprimer')}
          onPress={async () => {
            if (!(await confirm(tr('Supprimer {0} ?', old.name), tr('Ses rappels s’arrêtent.'), tr('Supprimer'), 'danger'))) return;
            deleteSupplement(id);
            router.back();
          }}
        />
      ) : null}
    </Page>
  );
}
