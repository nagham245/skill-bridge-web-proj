import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { MessagesSquare, SendHorizontal } from 'lucide-react';
import { messagesApi, type MessagePage } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { errorMessage } from '@/api/client';
import { useSocket, useProjectRoom } from '@/context/SocketContext';
import { useUser } from '@/context/AuthContext';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { formatDate, formatTime } from '@/lib/format';
import type { Message } from '@/lib/types';

const PAGE = 30;
const MAX = 2000;

/** Real-time project chat: REST history (cursor pages) + Socket.IO for new messages. */
export function ChatPanel({ projectId, className }: { projectId: number; className?: string }) {
  const user = useUser();
  const toast = useToast();
  const qc = useQueryClient();
  const { socket, status } = useSocket();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const prevHeight = useRef<number | null>(null);

  const key = qk.messages(projectId);
  const { data, error, refetch, isPending, fetchNextPage, hasNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => messagesApi.list(projectId, { limit: PAGE, before: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.pagination.hasMore ? (last.pagination.nextBefore ?? undefined) : undefined),
    staleTime: 0,
  });

  const append = (m: Message) =>
    qc.setQueryData<InfiniteData<MessagePage, number | undefined>>(key, (old) => {
      if (!old) return old;
      if (old.pages.some((p) => p.messages.some((x) => x.id === m.id))) return old;
      const [first, ...rest] = old.pages;
      return { ...old, pages: [{ ...first, messages: [...first.messages, m] }, ...rest] };
    });

  const { joined } = useProjectRoom(projectId, true, {
    onMessage: (m) => {
      const el = scroller.current;
      stickToBottom.current = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120 || m.sender?.id === user.id;
      append(m);
    },
  });

  // pages[0] is the newest page; each page is oldest-first.
  const messages = useMemo(() => (data ? [...data.pages].reverse().flatMap((p) => p.messages) : []), [data]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prevHeight.current !== null) {
      el.scrollTop = el.scrollHeight - prevHeight.current; // keep position after loading older messages
      prevHeight.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length]);

  useEffect(() => {
    stickToBottom.current = true;
  }, [projectId]);

  const loadOlder = () => {
    if (scroller.current) prevHeight.current = scroller.current.scrollHeight;
    void fetchNextPage();
  };

  const send = async () => {
    const content = text.trim();
    if (!content || content.length > MAX) return;
    setSending(true);
    stickToBottom.current = true;
    try {
      if (socket && status === 'connected' && joined) {
        const res = await new Promise<{ ok: boolean; message?: string }>((resolve) => socket.timeout(8000).emit('message:send', { projectId, content }, (err: Error | null, r: { ok: boolean; message?: string }) => resolve(err ? { ok: false, message: 'The server did not answer in time.' } : r)));
        if (!res.ok) throw new Error(res.message || 'Message not sent');
      } else {
        // REST fallback while the live connection is down; the server still broadcasts it.
        append(await messagesApi.send(projectId, content));
      }
      setText('');
    } catch (err) {
      toast.error('Message not sent', errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  let lastDay = '';
  return (
    <div className={cn('card flex min-h-0 flex-col overflow-hidden', className)}>
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6" aria-live="polite" aria-label="Messages">
        {isPending ? (
          <div className="grid h-full place-items-center">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : messages.length === 0 ? (
          <EmptyState className="h-full" icon={<MessagesSquare className="size-5" />} title="No messages yet" description="Start the conversation with your team." />
        ) : (
          <>
            {hasNextPage && (
              <div className="mb-4 text-center">
                <Button size="sm" variant="ghost" loading={isFetchingNextPage} onClick={loadOlder}>
                  Load older messages
                </Button>
              </div>
            )}
            <ol className="space-y-1">
              {messages.map((m, i) => {
                const day = formatDate(m.createdAt, { weekday: 'long', month: 'short', day: 'numeric' });
                const showDay = day !== lastDay;
                lastDay = day;
                const prev = messages[i - 1];
                const grouped = !showDay && prev && prev.sender?.id === m.sender?.id && new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000;
                const mine = m.sender?.id === user.id;
                return (
                  <li key={m.id}>
                    {showDay && (
                      <div className="my-4 flex items-center gap-3 text-[11px] font-medium text-ink-3">
                        <span className="h-px flex-1 bg-line" />
                        {day}
                        <span className="h-px flex-1 bg-line" />
                      </div>
                    )}
                    <div className={cn('flex gap-3', mine && 'flex-row-reverse', grouped ? 'mt-0.5' : 'mt-3')}>
                      <div className="w-8 shrink-0">{!grouped && <Avatar id={m.sender?.id} name={m.sender?.name ?? '?'} size="sm" />}</div>
                      <div className={cn('flex max-w-[78%] flex-col', mine && 'items-end')}>
                        {!grouped && (
                          <p className={cn('mb-1 flex items-baseline gap-2 text-xs', mine && 'flex-row-reverse')}>
                            {m.sender ? (
                              <Link to={mine ? '/profile' : `/users/${m.sender.id}`} className="font-medium text-ink-2 hover:text-ink">
                                {mine ? 'You' : m.sender.name}
                              </Link>
                            ) : (
                              <span className="font-medium text-ink-3">Deleted user</span>
                            )}
                            <time className="text-ink-3" dateTime={m.createdAt}>
                              {formatTime(m.createdAt)}
                            </time>
                          </p>
                        )}
                        <div
                          className={cn(
                            'rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
                            mine ? 'rounded-tr-md bg-brand-500 text-on-brand' : 'rounded-tl-md border border-line bg-surface-2 text-ink'
                          )}
                          title={formatDate(m.createdAt, { dateStyle: 'medium', timeStyle: 'short' } as Intl.DateTimeFormatOptions)}
                        >
                          {m.content}
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </div>
      <form
        className="border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={MAX}
            placeholder="Write a message…"
            aria-label="Message"
            className="field max-h-40 min-h-10 flex-1 resize-none py-2.5"
          />
          <Button type="submit" className="h-10" loading={sending} disabled={!text.trim()} icon={<SendHorizontal className="size-4" />} aria-label="Send message">
            <span className="hidden sm:inline">Send</span>
          </Button>
        </div>
        <p className="mt-1.5 flex justify-between px-1 text-[11px] text-ink-3">
          <span>{status === 'connected' ? 'Enter to send, Shift+Enter for a new line' : 'Live connection is down. Messages are sent and you will see new ones after reconnecting.'}</span>
          {text.length > MAX - 200 && <span className={cn(text.length >= MAX && 'text-danger')}>{text.length}/{MAX}</span>}
        </p>
      </form>
    </div>
  );
}
