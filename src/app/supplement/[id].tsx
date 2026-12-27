import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import { parseNum } from '@/lib/format';
import { askPermission } from '@/lib/notify';
import { deleteSupplement, getState, saveSupplement } from '@/store/store';
import { Choice } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { Button, Card, Field, Page, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

/** Lit « 8:05 », « 8h05 » ou « 8 ». */
function parseTime(text: string) {
  const m = text.trim().match(/^(\d{1,2})(?:\s*[:h]\s*(\d{2})?)?$/i);
  const [hour, minute] = [Number(m?.[1]), Number(m?.[2] ?? 0)];
  return m && hour < 24 && minute < 60 ? { hour, minute } : null;
}

export default dailyScreen(SupplementEdit);

function SupplementEdit() {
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
    const at = parseTime(time);
    if (!name.trim()) return notice('Nom manquant', 'Écris le nom de ton complément.');
    if (type === 'heure' && !at) return notice('Heure non reconnue', 'Écris-la sous la forme 8:30.');
    const left = parseNum(stock);
    saveSupplement({
      id, name: name.trim(), dose: dose.trim(), when: type === 'heure' ? { type, ...at! } : { type }, stock: left === null ? null : Math.round(left),
    });
    router.back();
    if (Platform.OS !== 'web' && !(await askPermission()))
      notice('Notifications désactivées', 'Ton complément est noté, mais je ne pourrai pas te le rappeler. Autorise les notifications dans les réglages du téléphone.');
  };

  return (
    <Page>
      <Field label="Nom" placeholder="Vitamine D" value={name} onChangeText={setName} maxLength={40} />
      <Field label="Dose (facultatif)" placeholder="Celle de l’étiquette ou de ton médecin" value={dose} onChangeText={setDose} maxLength={40} />
      {creatine ? <Txt c="danger">En France, la limite pour la créatine en complément est de 3 g par jour.</Txt> : null}
      <Card>
        <Choice
          label="Quand ?" value={type} onChange={setType}
          options={[{ value: 'heure', label: 'À heure fixe' }, { value: 'apres-seance', label: 'Après la séance' }]}
        />
        {type === 'heure' ? <Field label="Heure" placeholder="8:30" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" maxLength={5} /> : null}
      </Card>
      <Field label="Doses restantes dans le pot (facultatif)" keyboardType="number-pad" value={stock} onChangeText={setStock} maxLength={4} hint="Je te préviens une semaine avant la fin." />
      <Button label="Enregistrer" onPress={save} />
      {old ? (
        <Button
          kind="danger" icon="trash" label="Supprimer"
          onPress={async () => {
            if (!(await confirm(`Supprimer ${old.name} ?`, 'Ses rappels s’arrêtent.', 'Supprimer'))) return;
            deleteSupplement(id);
            router.back();
          }}
        />
      ) : null}
    </Page>
  );
}
