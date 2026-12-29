import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { tr } from '@/i18n';
import {
  addComment, deleteComment, fetchComments, fetchPost, setCommentLike, threads, type Comment,
} from '@/lib/community';
import { GOLD_COMMENT } from '@/lib/economy';
import { ago } from '@/lib/format';
import { buy } from '@/store/store';
import { confirm } from '@/ui/dialogs';
import { useLoad, useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Chip, Empty, Field, IconButton, Loading, Page, Row, Txt } from '@/ui/kit';
import { Action, attempt, Avatar, HiddenNote, PostCard, SafetyMenu, WithAccount } from '@/ui/social';
import { useColors } from '@/ui/theme';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <PostView id={id} me={me} />}</WithAccount></Page>;
}

function PostView({ id, me }: { id: string; me: string }) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [gold, setGold] = useState(false);
  const [replyTo, setReplyTo] = useState<{ threadId: string; name: string } | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const { coins } = useProgress();
  const { data, setData, error, reload } = useLoad(async () => {
    const [post, comments] = await Promise.all([fetchPost(id, me), fetchComments(id, me)]);
    return { post, comments };
  }, `${id} ${me}`);
  if (!data) return error ? <Empty title={tr('Chargement impossible')} text={error} /> : <Loading />;
  const { post, comments } = data;
  if (!post) return <Empty title={tr('Publication indisponible')} text={tr('Elle a été supprimée ou n’est pas visible.')} />;
  const reply = (thread: Comment, to: Comment) => {
    // Une réponse masquée par un blocage reste seule : on répond alors à la publication.
    if (!thread.parent_id) setReplyTo({ threadId: thread.id, name: to.author.display_name });
    setGold(false);
    if (to !== thread) setText((t) => t || `@${to.author.username} `);
    input.current?.focus();
  };
  return (
    <>
      <PostCard open post={post} me={me} onChange={(n) => setData({ ...data, post: n })} onGone={() => router.back()} />
      {comments.length ? (
        <Card>
          {threads(comments).map(({ comment, replies }) => (
            <View key={comment.id} style={{ gap: 12 }}>
              {[comment, ...replies].map((c) => (
                <CommentRow
                  key={c.id} comment={c} me={me} reply={c !== comment} answered={c === comment && replies.length > 0}
                  canDelete={c.author.id === me || post.author.id === me} onGone={reload}
                  onChange={(n) => setData({ post, comments: comments.map((x) => (x.id === n.id ? n : x)) })}
                  onReply={() => reply(comment, c)}
                />
              ))}
            </View>
          ))}
        </Card>
      ) : null}
      {replyTo ? (
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="label" style={{ flex: 1 }}>{tr('Tu réponds à {0}', replyTo.name)}</Txt>
          <IconButton icon="close" size={18} label={tr('Annuler la réponse')} onPress={() => setReplyTo(null)} />
        </Row>
      ) : null}
      <Field ref={input} label={replyTo ? tr('Ta réponse') : tr('Ton commentaire')} value={text} onChangeText={setText} multiline maxLength={500} />
      {post.author.id === me || replyTo ? null : (
        <Row>
          <Chip label={tr('En or, {0} jetons', GOLD_COMMENT)} on={gold} onPress={() => setGold(!gold && coins >= GOLD_COMMENT)} />
          <Txt v="small" c="muted" style={{ flex: 1 }}>{coins >= GOLD_COMMENT ? tr('Il reste en haut des commentaires.') : tr('Tu as {0} jetons.', coins)}</Txt>
        </Row>
      )}
      <Button
        label={tr('Envoyer')} busy={busy} disabled={!text.trim()}
        onPress={async () => {
          setBusy(true);
          if (await attempt(() => addComment(id, text, { gold, parentId: replyTo?.threadId }))) {
            if (gold) buy('or', GOLD_COMMENT);
            setText('');
            setGold(false);
            setReplyTo(null);
            await reload();
          }
          setBusy(false);
        }}
      />
    </>
  );
}

function CommentRow({ comment, me, reply, answered, canDelete, onGone, onChange, onReply }: {
  comment: Comment; me: string; reply: boolean; answered: boolean; canDelete: boolean;
  onGone: () => void; onChange: (c: Comment) => void; onReply: () => void;
}) {
  const c = useColors();
  const now = useNow(60000);
  const [menu, setMenu] = useState(false);
  const like = async () => {
    const liked = !comment.liked;
    onChange({ ...comment, liked, likes: comment.likes + (liked ? 1 : -1) });
    if (!(await attempt(() => setCommentLike(comment.id, me, liked)))) onChange(comment);
  };
  return (
    <View style={{ gap: 6, marginLeft: reply ? 42 : 0 }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Pressable accessibilityRole="link" accessibilityLabel={comment.author.display_name} onPress={() => router.push({ pathname: '/user/[id]', params: { id: comment.author.id } })}>
          <Avatar person={comment.author} size={reply ? 26 : 32} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Txt v="small" c="muted">{comment.author.display_name}, {ago(Date.parse(comment.created_at), now)}</Txt>
          <Txt v={comment.gold ? 'strong' : 'body'}>{comment.body}</Txt>
          {comment.hidden ? <HiddenNote /> : null}
          {comment.gold ? <Txt v="label" c="gold">{tr('Encouragement en or')}</Txt> : null}
          <Row style={{ gap: 18 }}>
            <Action icon={comment.liked ? 'heartOn' : 'heart'} size={18} color={comment.liked ? c.accent : c.muted} n={comment.likes}
              label={comment.liked ? tr('Retirer mon j’aime') : tr('J’aime')} onPress={like} />
            <Pressable accessibilityRole="button" hitSlop={6} onPress={onReply} style={{ minHeight: 40, justifyContent: 'center' }}>
              <Txt v="label" c="muted">{tr('Répondre')}</Txt>
            </Pressable>
          </Row>
        </View>
        {canDelete ? (
          <IconButton
            icon="trash" size={18} label={tr('Supprimer le commentaire')}
            onPress={async () => {
              if (answered && !(await confirm(tr('Supprimer ce commentaire ?'), tr('Ses réponses seront supprimées aussi.'), tr('Supprimer'), 'danger'))) return;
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
