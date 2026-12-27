import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { tr } from '@/i18n';
import { addComment, deleteComment, fetchComments, fetchPost, type Comment } from '@/lib/community';
import { GOLD_COMMENT } from '@/lib/economy';
import { ago } from '@/lib/format';
import { buy } from '@/store/store';
import { useLoad, useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Chip, Empty, Field, IconButton, Loading, Page, Row, Txt } from '@/ui/kit';
import { attempt, Avatar, PostCard, SafetyMenu, WithAccount } from '@/ui/social';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <PostView id={id} me={me} />}</WithAccount></Page>;
}

function PostView({ id, me }: { id: string; me: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [gold, setGold] = useState(false);
  const { coins } = useProgress();
  const { data, setData, error, reload } = useLoad(async () => {
    const [post, comments] = await Promise.all([fetchPost(id, me), fetchComments(id)]);
    return { post, comments };
  }, `${id} ${me}`);
  if (!data) return error ? <Empty title={tr('Chargement impossible')} text={error} /> : <Loading />;
  const { post, comments } = data;
  if (!post) return <Empty title={tr('Publication indisponible')} text={tr('Elle a été supprimée ou n’est pas visible.')} />;
  return (
    <>
      <PostCard open post={post} me={me} onChange={(n) => setData({ ...data, post: n })} onGone={() => router.back()} />
      {comments.length ? (
        <Card>
          {comments.map((c) => (
            <CommentRow key={c.id} comment={c} me={me} canDelete={c.author.id === me || post.author.id === me} onGone={reload} />
          ))}
        </Card>
      ) : null}
      <Field label={tr('Ton commentaire')} value={text} onChangeText={setText} multiline maxLength={500} />
      {post.author.id === me ? null : (
        <Row>
          <Chip label={tr('En or, {0} jetons', GOLD_COMMENT)} on={gold} onPress={() => setGold(!gold && coins >= GOLD_COMMENT)} />
          <Txt v="small" c="muted" style={{ flex: 1 }}>{coins >= GOLD_COMMENT ? tr('Il reste en haut des commentaires.') : tr('Tu as {0} jetons.', coins)}</Txt>
        </Row>
      )}
      <Button
        label={tr('Envoyer')} busy={busy} disabled={!text.trim()}
        onPress={async () => {
          setBusy(true);
          if (await attempt(() => addComment(id, text, gold))) {
            if (gold) buy('or', GOLD_COMMENT);
            setText('');
            setGold(false);
            await reload();
          }
          setBusy(false);
        }}
      />
    </>
  );
}

function CommentRow({ comment, me, canDelete, onGone }: { comment: Comment; me: string; canDelete: boolean; onGone: () => void }) {
  const now = useNow(60000);
  const [menu, setMenu] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar person={comment.author} size={32} />
        <View style={{ flex: 1 }}>
          <Txt v="small" c="muted">{comment.author.display_name}, {ago(Date.parse(comment.created_at), now)}</Txt>
          <Txt v={comment.gold ? 'strong' : 'body'}>{comment.body}</Txt>
          {comment.gold ? <Txt v="label" c="gold">{tr('Encouragement en or')}</Txt> : null}
        </View>
        {canDelete ? (
          <IconButton
            icon="trash" size={18} label={tr('Supprimer le commentaire')}
            onPress={async () => {
              if (await attempt(() => deleteComment(comment.id))) onGone();
            }}
          />
        ) : null}
        {comment.author.id === me ? null : (
          <IconButton icon="more" size={18} label={tr('Signaler ou bloquer')} onPress={() => setMenu(!menu)} />
        )}
      </Row>
      {menu ? <SafetyMenu type="comment" id={comment.id} authorId={comment.author.id} onHidden={onGone} /> : null}
    </View>
  );
}
