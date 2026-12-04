import { useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CloudOff, Download, FileImage, FileSpreadsheet, FileText, FileType2, Presentation, Trash2, UploadCloud, File as FileIcon } from 'lucide-react';
import { attachmentsApi } from '@/api/endpoints';
import { qk } from '@/api/keys';
import { ApiError, errorMessage } from '@/api/client';
import { Card, CardHeader, Pagination } from '@/components/ui/Layout';
import { Button, IconButton } from '@/components/ui/Button';
import { Callout, EmptyState, ErrorState, SkeletonRows } from '@/components/ui/Feedback';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/components/ui/cn';
import { formatBytes, timeAgo } from '@/lib/format';
import type { Attachment } from '@/lib/types';
import { useProject } from './ProjectLayout';

// Same rules as the backend upload middleware: 5 MB; PDF, PNG, JPG, WEBP, TXT, DOCX, PPTX, XLSX.
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt', 'docx', 'pptx', 'xlsx'];
const ACCEPT = ALLOWED_EXT.map((e) => `.${e}`).join(',');
const UNAVAILABLE_KEY = 'sb:uploads-unavailable';

const iconFor = (mime: string) =>
  mime.startsWith('image/') ? FileImage : mime === 'application/pdf' ? FileType2 : mime.includes('sheet') ? FileSpreadsheet : mime.includes('presentation') ? Presentation : mime.startsWith('text/') || mime.includes('word') ? FileText : FileIcon;

export default function FilesTab() {
  const { project, canManage, user } = useProject();
  const toast = useToast();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [page, setPage] = useState(1);
  const [drag, setDrag] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  // Remember for this browser session that the server has no file storage configured (HTTP 503).
  const [unavailable, setUnavailable] = useState(() => sessionStorage.getItem(UNAVAILABLE_KEY) === '1');
  const [deleting, setDeleting] = useState<Attachment | null>(null);

  const query = { page, limit: 12 };
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.attachments(project.id, query), queryFn: () => attachmentsApi.list(project.id, query), placeholderData: keepPreviousData });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['project', project.id, 'attachments'] });
    qc.invalidateQueries({ queryKey: qk.analytics(project.id) });
  };

  const upload = useMutation({
    mutationFn: (file: File) => attachmentsApi.upload(project.id, file),
    onSuccess: (a) => {
      toast.success('File uploaded', a.fileName);
      setPage(1);
      refresh();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.status === 503) {
        sessionStorage.setItem(UNAVAILABLE_KEY, '1');
        setUnavailable(true);
        return;
      }
      setLocalError(errorMessage(err));
    },
  });
  const remove = useMutation({
    mutationFn: (a: Attachment) => attachmentsApi.remove(project.id, a.id),
    onSuccess: () => {
      toast.success('File deleted');
      setDeleting(null);
      refresh();
    },
    onError: (err) => toast.error('Could not delete the file', errorMessage(err)),
  });

  const pick = (file?: File) => {
    setLocalError(null);
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXT.includes(ext)) return setLocalError('This file type is not allowed. Use PDF, PNG, JPG, WEBP, TXT, DOCX, PPTX or XLSX.');
    if (file.size > MAX_BYTES) return setLocalError(`“${file.name}” is ${formatBytes(file.size)}. The limit is 5 MB.`);
    upload.mutate(file);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <Card className="lg:order-1">
        <CardHeader title="Project files" description={data ? `${data.pagination.total} ${data.pagination.total === 1 ? 'file' : 'files'}` : undefined} />
        {isPending ? (
          <SkeletonRows className="px-5 pb-5" rows={4} />
        ) : error ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : data.attachments.length === 0 ? (
          <EmptyState icon={<FileIcon className="size-5" />} title="No files yet" description="Specs, designs and documents shared with the team will appear here." />
        ) : (
          <ul className="divide-y divide-line border-t border-line">
            {data.attachments.map((a) => {
              const Icon = iconFor(a.mimeType);
              const canDelete = canManage || a.uploadedBy?.id === user.id;
              return (
                <li key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-500/12 text-brand-300">
                    <Icon className="size-4.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <a href={a.fileUrl} target="_blank" rel="noreferrer noopener" className="block truncate text-sm font-medium hover:text-brand-200">
                      {a.fileName}
                    </a>
                    <p className="truncate text-xs text-ink-3">
                      {formatBytes(a.size)} · {a.uploadedBy ? a.uploadedBy.name : 'Deleted user'} · {timeAgo(a.createdAt)}
                    </p>
                  </div>
                  <a href={a.fileUrl} target="_blank" rel="noreferrer noopener" className="grid size-8 place-items-center rounded-lg text-ink-2 hover:bg-white/[0.06] hover:text-ink" aria-label={`Open ${a.fileName}`}>
                    <Download className="size-4" />
                  </a>
                  {canDelete && (
                    <IconButton size="sm" label={`Delete ${a.fileName}`} onClick={() => setDeleting(a)}>
                      <Trash2 className="size-4" />
                    </IconButton>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="px-5 pb-4">
          <Pagination pagination={data?.pagination} onPage={setPage} />
        </div>
      </Card>

      <div className="space-y-4">
        {unavailable ? (
          <Card className="p-5">
            <div className="flex flex-col items-center text-center">
              <span className="grid size-12 place-items-center rounded-xl border border-warn/30 bg-warn/10 text-warn">
                <CloudOff className="size-5" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold">Uploads are unavailable</h3>
              <p className="mt-1.5 text-[13px] text-ink-3">File storage is not configured on this server, so new files cannot be uploaded. Existing files and the rest of SkillBridge keep working.</p>
              <Button
                size="sm"
                variant="ghost"
                className="mt-4"
                onClick={() => {
                  sessionStorage.removeItem(UNAVAILABLE_KEY);
                  setUnavailable(false);
                }}
              >
                Try again
              </Button>
            </div>
          </Card>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files[0]);
            }}
            className={cn('card flex flex-col items-center border-dashed p-6 text-center transition-colors', drag && 'border-brand-400 bg-brand-500/[0.06]')}
          >
            <span className="grid size-12 place-items-center rounded-xl bg-brand-500/12 text-brand-300">
              <UploadCloud className="size-5" />
            </span>
            <h3 className="mt-4 text-[15px] font-semibold">Upload a file</h3>
            <p className="mt-1 text-[13px] text-ink-3">Drag a file here or choose one. PDF, images, TXT, DOCX, PPTX or XLSX up to 5 MB.</p>
            <input ref={input} type="file" accept={ACCEPT} className="sr-only" onChange={(e) => (pick(e.target.files?.[0]), (e.target.value = ''))} aria-label="Choose a file" />
            <Button className="mt-4" loading={upload.isPending} onClick={() => input.current?.click()}>
              Choose file
            </Button>
          </div>
        )}
        {localError && <Callout tone="danger">{localError}</Callout>}
      </div>

      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting)}
        loading={remove.isPending}
        danger
        title="Delete this file?"
        description={deleting ? `“${deleting.fileName}” is removed for everyone.` : undefined}
        confirmLabel="Delete file"
      />
    </div>
  );
}
