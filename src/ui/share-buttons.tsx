import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { localized, tr } from '@/i18n';
import { shareStory, shareView, type ViewRef } from '@/lib/share-image';
import { storyApps, type StoryApp } from '@/lib/story';

import { Button, Row } from './kit';

const NAMES: Record<StoryApp, string> = localized({ instagram: 'Story Instagram', facebook: 'Story Facebook' });

/** Envoie l'image d'une vue hors d'Amigains : en story si l'application est là, sinon par le menu du téléphone. */
export function ShareButtons({ view, main, onShare }: { view: ViewRef; main?: boolean; onShare?: () => void }) {
  const [apps, setApps] = useState<StoryApp[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    const look = () => void storyApps().then((a) => { if (live) setApps(a); });
    look();
    // Instagram ou Facebook a pu être installé entre-temps.
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') look(); });
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const run = async (send: () => Promise<void>) => {
    onShare?.();
    setBusy(true);
    await send();
    setBusy(false);
  };

  return (
    <>
      {apps.length ? (
        <Row>
          {apps.map((app) => (
            <Button key={app} kind="plain" label={NAMES[app]} disabled={busy} style={{ flex: 1 }} onPress={() => run(() => shareStory(app, view))} />
          ))}
        </Row>
      ) : null}
      <Button
        kind={main ? 'primary' : 'plain'} icon="share" disabled={busy} onPress={() => run(() => shareView(view))}
        label={apps.length ? tr('Publication, message, autres') : tr('Instagram, Facebook et autres')}
      />
    </>
  );
}
