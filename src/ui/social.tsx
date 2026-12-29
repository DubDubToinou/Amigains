import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth';
import {
  blockPerson, deletePost, errorText, report, setLike, type Metric, type Person, type Post, type ReportTarget, type SharedWorkout,
} from '@/lib/community';
import { ago, duration, num, plural, volumeLabel } from '@/lib/format';
import { translateShared } from '@/lib/share';
import { useFace, useMyFace, type Face } from '@/lib/looks';
import { supabase } from '@/lib/supabase';

import { AvatarFace } from './avatar';
import { confirm, notice } from './dialogs';
import { useNow } from './hooks';
import { Icon } from './icons';
import { Button, Card, Empty, IconButton, Loading, Row, Txt } from './kit';
import { PostPhotos } from './post-photos';
import { WithTerms } from './terms';
import { useColors } from './theme';

/** Affiche `children` avec l'identifiant de la personne connectée, sinon invite à se connecter. */
export function WithAccount({ children }: { children: (me: string) => ReactNode }) {
  const { ready, session } = useAuth();
  if (!ready) return <Loading />;
  if (session) return <WithTerms me={session.user.id}>{() => children(session.user.id)}</WithTerms>;
  return supabase ? (
    <Empty
      title={tr('Entraîne-toi avec les autres')}
      text={tr('Partage tes séances, compare ton XP avec tes amis et retrouve les gens de ta salle.')}
      action={<Button label={tr('Se connecter')} onPress={() => router.push('/sign-in')} />}
    />
  ) : (
    <Empty
      title={tr('La communauté arrive bientôt')}
      text={tr('Le serveur n’est pas encore configuré. Tout le reste de l’application fonctionne sans compte.')}
    />
  );
}

export const metricText = (m: Metric, n: number) =>
  m === 'sessions' ? plural(n, 'séance') : m === 'volume' ? volumeLabel(n) : `${num(n)} min`;

export async function attempt(job: () => Promise<unknown>): Promise<boolean> {
  try {
    await job();
    return true;
  } catch (e) {
    notice(tr('Action impossible'), errorText(e));
    return false;
  }
}

/** Avatar ou photo dans une pastille ronde. */
export const FaceDisc = ({ face, size }: { face: Face; size: number }) =>
  face.kind === 'avatar' ? <AvatarFace look={face.look} size={size} /> : (
    <Image source={{ uri: face.uri, cacheKey: face.key }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessibilityElementsHidden />
  );

/** Avatar ou photo de la personne, ou son initiale si elle n'a rien choisi ou le réserve à ses amis. */
export function Avatar({ person, size = 42 }: { person: Person; size?: number }) {
  const c = useColors();
  const face = useFace(person.id);
  if (face) return <FaceDisc face={face} size={size} />;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, backgroundColor: c.glossBottom, alignItems: 'center', justifyContent: 'center',
      }}>
      <Txt v="heading" style={{ color: c.onGloss, fontSize: size * 0.48, lineHeight: size * 0.6 }}>
        {person.display_name.slice(0, 1).toUpperCase()}
      </Txt>
    </View>
  );
}

const REASONS = ['Spam', 'Harcèlement ou haine', 'Nudité ou contenu sexuel', 'Contenu choquant', 'Conseil dangereux'];

/** Dit à l'auteur pourquoi les autres ne voient plus ce qu'il a écrit. */
export const HiddenNote = () => <Txt v="small" c="danger">{tr('Masqué après un signalement. Une question ? contact@amigains.com')}</Txt>;

/** Signaler et bloquer, exigés par les magasins d'applications pour tout contenu publié par les membres. */
export function SafetyMenu({
  type, id, authorId, onHidden,
}: { type: ReportTarget; id: string; authorId: string | null; onHidden: () => void }) {
  const c = useColors();
  return (
    <View style={{ gap: 6, backgroundColor: c.sunken, borderRadius: 12, padding: 12 }}>
      <Txt v="strong">{tr('Signaler')}</Txt>
      {REASONS.map((r) => (
        <Pressable
          key={r} accessibilityRole="button" style={{ minHeight: 42, justifyContent: 'center' }}
          onPress={async () => {
            if (!(await attempt(() => report(type, id, r)))) return;
            notice(tr('Merci'), tr('Ton signalement a été transmis à la modération.'));
            if (type === 'post' || type === 'comment') onHidden(); // Le serveur vient de le masquer.
          }}>
          <Txt>{tr(r)}</Txt>
        </Pressable>
      ))}
      {authorId ? (
        <Button
          kind="danger" label={tr('Bloquer cette personne')}
          onPress={async () => {
            const ok = await confirm(tr('Bloquer cette personne ?'), tr('Vous ne verrez plus rien l’un de l’autre. Elle n’en sera pas informée.'), tr('Bloquer'), 'danger');
            if (ok && (await attempt(() => blockPerson(authorId)))) onHidden();
          }}
        />
      ) : null}
    </View>
  );
}

export function SharedWorkoutView({ w: saved }: { w: SharedWorkout }) {
  const w = translateShared(saved);
  const c = useColors();
  return (
    <View style={{ backgroundColor: c.sunken, borderRadius: 12, padding: 12, gap: 6 }}>
      <Txt v="heading">{w.title}</Txt>
      <Txt v="small" c="muted">
        {[duration(w.durationSec * 1000), plural(w.sets, 'série'), w.volumeKg ? volumeLabel(w.volumeKg) : null]
          .filter(Boolean).join(', ')}
      </Txt>
      {w.exercises.slice(0, 6).map((e, i) => (
        <Row key={i} style={{ justifyContent: 'space-between' }}>
          <Txt v="small" style={{ flex: 1 }}>{e.sets} × {e.name}</Txt>
          <Txt v="label">{e.best}</Txt>
        </Row>
      ))}
      {w.exercises.length > 6 ? <Txt v="small" c="muted">{tr('et {0}', plural(w.exercises.length - 6, 'autre exercice', 'autres exercices'))}</Txt> : null}
    </View>
  );
}

export function PostCard({
  post, me, onChange, onGone, open,
}: { post: Post; me: string; onChange: (p: Post) => void; onGone: () => void; open?: boolean }) {
  const c = useColors();
  const now = useNow(60000);
  const [menu, setMenu] = useState(false);
  const mine = post.author.id === me;

  const like = async () => {
    const liked = !post.liked;
    onChange({ ...post, liked, likes: post.likes + (liked ? 1 : -1) });
    if (!(await attempt(() => setLike(post.id, me, liked)))) onChange(post);
  };

  return (
    <Card>
      <Row>
        <Pressable
          accessibilityRole="link" style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: post.author.id } })}>
          <Row>
            <Avatar person={post.author} />
            <View style={{ flex: 1 }}>
              <Txt v="strong">{post.author.display_name}</Txt>
              <Txt v="small" c="muted">@{post.author.username}, {ago(Date.parse(post.created_at), now)}</Txt>
            </View>
          </Row>
        </Pressable>
        {mine ? (
          <IconButton
            icon="trash" label={tr('Supprimer la publication')}
            onPress={async () => {
              if ((await confirm(tr('Supprimer cette publication ?'), tr('Ses commentaires seront supprimés aussi.'), tr('Supprimer'), 'danger')) &&
                (await attempt(() => deletePost(post)))) onGone();
            }}
          />
        ) : (
          <IconButton icon="more" label={tr('Signaler ou bloquer')} onPress={() => setMenu(!menu)} />
        )}
      </Row>
      {menu ? <SafetyMenu type="post" id={post.id} authorId={post.author.id} onHidden={onGone} /> : null}
      {post.hidden ? <HiddenNote /> : null}
      {post.body ? <Txt>{post.body}</Txt> : null}
      {post.photos.length ? <PostPhotos photos={post.photos} author={post.author.display_name} /> : null}
      {post.audience === 'friends' ? <Txt v="small" c="muted">{tr('Visible par ses amis seulement')}</Txt> : null}
      {post.workout ? <SharedWorkoutView w={post.workout} /> : null}
      {open && post.likes ? (
        <Pressable accessibilityRole="link" style={{ minHeight: 40, justifyContent: 'center' }} onPress={() => router.push({ pathname: '/likes/[id]', params: { id: post.id } })}>
          <Txt v="label">{tr('Aimé par {0}', plural(post.likes, 'personne'))}</Txt>
        </Pressable>
      ) : null}
      <Row style={{ gap: 24 }}>
        <Action icon={post.liked ? 'heartOn' : 'heart'} color={post.liked ? c.accent : c.muted} n={post.likes} text={tr('J’aime')}
          label={post.liked ? tr('Retirer mon j’aime') : tr('J’aime')} onPress={like} />
        <Action icon="comment" color={c.muted} n={post.comments} text={open ? tr('Commentaires') : tr('Commenter')} label={tr('Commentaires')}
          onPress={open ? undefined : () => router.push({ pathname: '/post/[id]', params: { id: post.id } })} />
      </Row>
    </Card>
  );
}

/** Cœur plein : la police d'icônes d'Android et du web n'a que le contour. */
const FullHeart = ({ size, color }: { size: number; color: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path fill={color} d="M12 21l-1.45-1.3C5.4 15.1 2 12 2 8.2 2 5.2 4.4 3 7.3 3c1.8 0 3.5.8 4.7 2.2C13.2 3.8 14.9 3 16.7 3 19.6 3 22 5.2 22 8.2c0 3.8-3.4 6.9-8.55 11.5L12 21z" />
  </Svg>
);

export function Action({ icon, color, n, label, text, size = 22, onPress }: {
  icon: 'heart' | 'heartOn' | 'comment'; color: string; n: number; label: string; text?: string; size?: number; onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${label}, ${n}`} onPress={onPress} disabled={!onPress} hitSlop={6}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 }}>
      {icon === 'heartOn' ? <FullHeart size={size} color={color} /> : <Icon name={icon} size={size} color={color} />}
      <Txt v="small">{text ? `${text}${n ? ` ${n}` : ''}` : n || ''}</Txt>
    </Pressable>
  );
}

export function RankRow({ rank, person, me, value, sub }: { rank: number; person: Person; me: string; value: string; sub?: string }) {
  const c = useColors();
  const medal = ['#F2C230', '#A9B8B0', '#C08A55'][rank - 1];
  const mine = person.id === me;
  return (
    <Pressable
      accessibilityRole="link" onPress={() => router.push({ pathname: '/user/[id]', params: { id: person.id } })}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: 12,
        backgroundColor: mine ? c.sunken : undefined,
      }}>
      <View
        style={{
          width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: medal,
        }}>
        <Txt v="heading" style={medal ? { color: c.onGold } : undefined}>{rank}</Txt>
      </View>
      <Avatar person={person} size={36} />
      <View style={{ flex: 1 }}>
        <Txt v="strong">{person.display_name}{mine ? tr(' (toi)') : ''}</Txt>
        {sub ? <Txt v="small" c="muted">{sub}</Txt> : null}
      </View>
      <Txt v="heading">{value}</Txt>
    </Pressable>
  );
}

/** Bouton vers mon profil : mon avatar ou ma photo dès qu'ils existent. */
export function ProfileButton() {
  const face = useMyFace();
  const open = () => router.push('/profile');
  if (!face) return <IconButton icon="profile" size={28} label={tr('Mon profil')} onPress={open} />;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tr('Mon profil')} onPress={open} hitSlop={4} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
      <FaceDisc face={face} size={44} />
    </Pressable>
  );
}
