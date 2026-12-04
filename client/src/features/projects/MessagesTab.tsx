import { ChatPanel } from '@/features/messages/ChatPanel';
import { useProject } from './ProjectLayout';

export default function MessagesTab() {
  const { project } = useProject();
  return <ChatPanel projectId={project.id} className="h-[calc(100dvh-19rem)] min-h-[420px]" />;
}
