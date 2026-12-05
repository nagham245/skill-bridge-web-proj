import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AtSign, MessageCircle, Send, Trash2 } from 'lucide-react';
import { tasksApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { Avatar } from '@/components/ui/Avatar';
import { Button, IconButton } from '@/components/ui/Button';
import { ErrorState, Spinner } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { timeAgo } from '@/lib/format';
import type { MemberBasic, TaskComment, UserBasic } from '@/lib/types';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Shows the comment text with each @Name of a mentioned member highlighted. */
function CommentBody({ body, mentioned }: { body: string; mentioned: UserBasic[] }) {
  if (!mentioned.length) return <>{body}</>;
  const names = [...mentioned].sort((a, b) => b.name.length - a.name.length);
  const re = new RegExp(`@(${names.map((u) => escapeRe(u.name)).join('|')})`, 'g');
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of body.matchAll(re)) {
    out.push(body.slice(last, m.index));
    out.push(
      <span key={m.index} className="rounded bg-violet-500/15 px-1 font-medium text-violet-300">
        {m[0]}
      </span>
    );
    last = (m.index ?? 0) + m[0].length;
  }
  out.push(body.slice(last));
  return <>{out}</>;
}

/** The "@query" being typed right before the caret, if any. */
function mentionQueryAt(text: string, caret: number) {
  const m = /(^|\s)@([^\s@]{0,30})$/.exec(text.slice(0, caret));
  return m ? { query: m[2], start: caret - m[2].length - 1 } : null;
}

export function TaskComments({
  projectId,
  taskId,
  members,
  me,
  canModerate,
}: {
  projectId: number;
  taskId: number;
  members: MemberBasic[];
  me: UserBasic;
  canModerate: boolean;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<UserBasic[]>([]);
  const [suggest, setSuggest] = useState<{ query: string; start: number } | null>(null);
  const [active, setActive] = useState(0);
  // caret position to restore right after a mention is inserted (before the next keystroke)
  const pendingCaret = useRef<number | null>(null);
  const key = qk.comments(projectId, taskId);

  const { data: comments, isPending, error, refetch } = useQuery({ queryKey: key, queryFn: () => tasksApi.comments(projectId, taskId) });

  const others = useMemo(() => members.map((m) => m.user).filter((u) => u.id !== me.id), [members, me.id]);
  const byId = useMemo(() => new Map(members.map((m) => [m.user.id, m.user])), [members]);
  const options = suggest ? others.filter((u) => u.name.toLowerCase().includes(suggest.query.toLowerCase())).slice(0, 6) : [];

  const add = useMutation({
    mutationFn: () => {
      const body = text.trim();
      // keep only the people whose @Name is still in the text
      const mentions = picked.filter((u) => body.includes(`@${u.name}`)).map((u) => u.id);
      return tasksApi.addComment(projectId, taskId, { body, mentions });
    },
    onSuccess: (comment) => {
      qc.setQueryData<TaskComment[]>(key, (old) => [...(old ?? []).filter((c) => c.id !== comment.id), comment]);
      setText('');
      setPicked([]);
      setSuggest(null);
    },
    onError: (err) => toast.error('Could not post the comment', errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: (commentId: number) => tasksApi.removeComment(projectId, taskId, commentId),
    onSuccess: (_r, commentId) => qc.setQueryData<TaskComment[]>(key, (old) => (old ?? []).filter((c) => c.id !== commentId)),
    onError: (err) => toast.error('Could not delete the comment', errorMessage(err)),
  });

  const choose = (u: UserBasic) => {
    if (!suggest || !box.current) return;
    const caret = box.current.selectionStart;
    const next = `${text.slice(0, suggest.start)}@${u.name} ${text.slice(caret)}`;
    setText(next);
    setPicked((p) => (p.some((x) => x.id === u.id) ? p : [...p, u]));
    setSuggest(null);
    pendingCaret.current = suggest.start + u.name.length + 2;
  };

  useLayoutEffect(() => {
    const pos = pendingCaret.current;
    if (pos === null || !box.current) return;
    pendingCaret.current = null;
    box.current.focus();
    box.current.setSelectionRange(pos, pos);
  }, [text]);

  const onChange = (value: string, caret: number) => {
    setText(value);
    setSuggest(mentionQueryAt(value, caret));
    setActive(0);
  };

  const canSend = text.trim().length > 0 && !add.isPending;

  return (
    <section aria-labelledby={`comments-${taskId}`}>
      <p id={`comments-${taskId}`} className="label-eyebrow mb-3 flex items-center gap-1.5">
        <MessageCircle className="size-3.5" aria-hidden /> Discussion {comments?.length ? `· ${comments.length}` : ''}
      </p>

      {isPending ? (
        <div className="py-4 text-center">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : comments.length === 0 ? (
        <p className="mb-3 text-sm text-ink-3">No comments yet. Type @ to mention a teammate.</p>
      ) : (
        <ol className="mb-4 space-y-3">
          {comments.map((c) => {
            const mine = c.author?.id === me.id;
            const mentioned = c.mentions.map((id) => byId.get(id)).filter((u): u is UserBasic => !!u);
            return (
              <li key={c.id} className="group flex animate-fade-up gap-3">
                {c.author ? <Avatar id={c.author.id} name={c.author.name} size="sm" /> : <span className="size-8 shrink-0 rounded-full bg-surface-3" />}
                <div className="min-w-0 flex-1 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                  <div className="flex items-center gap-2 text-xs">
                    {c.author ? (
                      <Link to={mine ? '/profile' : `/users/${c.author.id}`} className="font-medium text-ink hover:text-brand-200">
                        {c.author.name}
                      </Link>
                    ) : (
                      <span className="text-ink-3">Former member</span>
                    )}
                    <span className="text-ink-3">{timeAgo(c.createdAt)}</span>
                    {(mine || canModerate) && (
                      <IconButton
                        label="Delete comment"
                        size="sm"
                        className="-my-1.5 ml-auto size-7 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                        onClick={() => remove.mutate(c.id)}
                        disabled={remove.isPending}
                      >
                        <Trash2 className="size-3.5" />
                      </IconButton>
                    )}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line text-ink-2">
                    <CommentBody body={c.body} mentioned={mentioned} />
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <form
        className="relative flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (canSend) add.mutate();
        }}
      >
        <div className="relative flex-1">
          <textarea
            ref={box}
            value={text}
            rows={2}
            maxLength={1000}
            placeholder="Write a comment… use @ to mention"
            aria-label="Write a comment"
            className="field min-h-[60px] resize-y pr-8"
            onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
            onClick={(e) => setSuggest(mentionQueryAt(text, e.currentTarget.selectionStart))}
            onKeyDown={(e) => {
              if (options.length) {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((i) => (i + (e.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length);
                  return;
                }
                if (e.key === 'Enter' || e.key === 'Tab') {
                  e.preventDefault();
                  choose(options[active]);
                  return;
                }
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setSuggest(null);
                  return;
                }
              }
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && canSend) {
                e.preventDefault();
                add.mutate();
              }
            }}
          />
          <AtSign className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-ink-3" aria-hidden />
          {options.length > 0 && (
            <ul role="listbox" aria-label="Mention a teammate" className="absolute bottom-full left-0 z-10 mb-1 w-64 animate-drop-in overflow-hidden rounded-xl border border-line-strong bg-surface p-1 shadow-(--shadow-pop)">
              {options.map((u, i) => (
                <li key={u.id} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(u)}
                    onMouseEnter={() => setActive(i)}
                    className={cn('flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm', i === active ? 'bg-brand-500/15 text-ink' : 'text-ink-2')}
                  >
                    <Avatar id={u.id} name={u.name} size="xs" />
                    {u.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Button type="submit" size="md" disabled={!canSend} loading={add.isPending} icon={<Send className="size-4" />} aria-label="Post comment">
          <span className="hidden sm:inline">Send</span>
        </Button>
      </form>
    </section>
  );
}
