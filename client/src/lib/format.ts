const DAY = 86_400_000;

export const formatDate = (iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  iso ? new Intl.DateTimeFormat(undefined, opts).format(new Date(iso)) : '—';

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export const formatTime = (iso: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
export function timeAgo(iso: string) {
  const diff = new Date(iso).getTime() - Date.now();
  const abs = Math.abs(diff);
  if (abs < 60_000) return 'just now';
  if (abs < 3_600_000) return rtf.format(Math.round(diff / 60_000), 'minute');
  if (abs < DAY) return rtf.format(Math.round(diff / 3_600_000), 'hour');
  if (abs < 7 * DAY) return rtf.format(Math.round(diff / DAY), 'day');
  return formatDate(iso);
}

/** Human deadline text plus a tone for styling. */
export function deadlineInfo(iso: string | null, done = false): { text: string; tone: 'muted' | 'ok' | 'warn' | 'danger' } {
  if (!iso) return { text: 'No deadline', tone: 'muted' };
  const d = new Date(iso);
  const days = Math.floor((startOfDay(d) - startOfDay(new Date())) / DAY);
  if (done) return { text: `Due ${formatDate(iso, { month: 'short', day: 'numeric' })}`, tone: 'muted' };
  if (d.getTime() < Date.now()) return { text: days === 0 ? 'Overdue today' : `Overdue · ${formatDate(iso, { month: 'short', day: 'numeric' })}`, tone: 'danger' };
  if (days === 0) return { text: 'Due today', tone: 'warn' };
  if (days === 1) return { text: 'Due tomorrow', tone: 'warn' };
  if (days < 7) return { text: `Due in ${days} days`, tone: 'ok' };
  return { text: `Due ${formatDate(iso, { month: 'short', day: 'numeric' })}`, tone: 'muted' };
}
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export const isOverdue = (iso: string | null, status: string) => !!iso && status !== 'DONE' && new Date(iso).getTime() < Date.now();

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

export const pct = (n: number) => `${Math.round(n)}%`;

/** ISO string -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);
