import { cn } from '@/components/ui/cn';

/** Brand illustration: people (nodes) on either side joined by an arch of shared skills. */
export function BridgeGraphic({ className }: { className?: string }) {
  const skills = [
    { x: 92, y: 118, label: 'Python' },
    { x: 160, y: 74, label: 'UI/UX' },
    { x: 240, y: 58, label: 'React' },
    { x: 320, y: 74, label: 'SQL' },
    { x: 388, y: 118, label: 'DevOps' },
  ];
  return (
    <svg viewBox="0 0 480 220" className={cn('h-auto', className)} role="img" aria-label="Skills forming a bridge between two teammates">
      <defs>
        <linearGradient id="bg-arch" x1="0" x2="1">
          <stop offset="0" stopColor="#8d7bf7" stopOpacity="0.2" />
          <stop offset="0.5" stopColor="#a99bff" />
          <stop offset="1" stopColor="#8d7bf7" stopOpacity="0.2" />
        </linearGradient>
      </defs>
      <path d="M40 180H440" stroke="#2e3a60" strokeWidth="2" strokeLinecap="round" />
      {[120, 180, 240, 300, 360].map((x) => {
        const t = (x - 40) / 400;
        const y = 180 - 4 * 130 * t * (1 - t);
        return <path key={x} d={`M${x} ${y + 6}V180`} stroke="#2e3a60" strokeWidth="1.5" strokeDasharray="3 4" />;
      })}
      <path d="M40 180Q240 -80 440 180" fill="none" stroke="url(#bg-arch)" strokeWidth="2.5" />
      {skills.map((s, i) => (
        <g key={s.label} className="origin-center" style={{ animation: `fade-up .6s ${0.1 + i * 0.08}s both` }}>
          <rect x={s.x - 34} y={s.y - 13} width="68" height="26" rx="8" fill="#151d35" stroke="#2e3a60" />
          <circle cx={s.x - 21} cy={s.y} r="3" fill={i === 2 ? '#a99bff' : '#6d5ae6'} />
          <text x={s.x - 13} y={s.y + 4} fill="#b4bad0" fontSize="11" fontFamily="inherit" fontWeight="500">
            {s.label}
          </text>
        </g>
      ))}
      {[40, 440].map((x) => (
        <g key={x}>
          <circle cx={x} cy={180} r="17" fill="#10172b" stroke="#6d5ae6" strokeWidth="2" />
          <circle cx={x} cy={175} r="5" fill="#c9beff" />
          <path d={`M${x - 8} 189c2-5 14-5 16 0`} stroke="#c9beff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
        </g>
      ))}
    </svg>
  );
}
