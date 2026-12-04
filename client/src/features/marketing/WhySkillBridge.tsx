import type { ComponentType } from 'react';
import { CheckCircle2, Eye, FolderKanban, LayoutGrid, ShieldCheck, Target } from 'lucide-react';
import { Avatar } from '@/components/ui/Avatar';
import { Reveal, trackPointer } from '@/components/ui/Reveal';
import { cn } from '@/components/ui/cn';
import { useCycle, useInView, usePrefersReducedMotion } from '@/lib/motion';
import { CREW } from './Hero';
import { Accent, SectionHeading } from './SectionHeading';

const REASONS: { icon: ComponentType<{ className?: string }>; title: string; text: string }[] = [
  { icon: Target, title: 'Skills made explicit', text: 'Projects list the skills they need, so gaps are visible before they slow the team down.' },
  { icon: Eye, title: 'Matches you can read', text: 'See exactly which required skills you cover and which are missing, not a mystery score.' },
  { icon: LayoutGrid, title: 'One shared workspace', text: 'Tasks, chat, files and progress live together instead of across five different tools.' },
  { icon: ShieldCheck, title: 'Clear roles and access', text: 'Members, leaders and admins each see and change only what they should.' },
];

/* --------------------------------------------------------------------------------------------- */
/* Animated visualisation: teammates join a project one by one and its skill coverage fills in.  */
/* Positions are in a 560 x 380 box; HTML nodes sit on top of the SVG edges at the same points.  */
/* --------------------------------------------------------------------------------------------- */

const W = 560;
const H = 380;
const HUB = { x: 280, y: 190 };
const PEOPLE = [
  { ...CREW[0], x: 70, y: 80, skills: [0, 2] },
  { ...CREW[2], x: 70, y: 190, skills: [1] },
  { ...CREW[3], x: 70, y: 300, skills: [3, 0] },
];
const SKILLS = [
  { name: 'React', x: 480, y: 64 },
  { name: 'Figma', x: 480, y: 148 },
  { name: 'Node.js', x: 480, y: 232 },
  { name: 'SQL', x: 480, y: 316 },
];
const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const mx = (a.x + b.x) / 2;
  return `M${a.x} ${a.y} C ${mx} ${a.y}, ${mx} ${b.y}, ${b.x} ${b.y}`;
};

function CollaborationGraph() {
  const [ref, on] = useInView<HTMLDivElement>({ threshold: 0.35 });
  const reduced = usePrefersReducedMotion();
  // 1..3 people joined, then hold the full team for one extra beat before starting over.
  const tick = useCycle(PEOPLE.length + 1, 1900, on);
  const joined = reduced ? PEOPLE.length : Math.min(tick + 1, PEOPLE.length);
  const covered = new Set(PEOPLE.slice(0, joined).flatMap((p) => p.skills));
  const coverage = covered.size;

  return (
    <div ref={ref} className="glass relative overflow-hidden rounded-3xl p-5 shadow-(--shadow-pop) sm:p-7">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_50%,rgb(67_102_241/0.16),transparent_70%)]" aria-hidden />
      <div className="relative flex items-center justify-between gap-3">
        <div>
          <p className="label-eyebrow">Example team</p>
          <p className="mt-1 text-[15px] font-semibold">Building the Campus Events App</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-ink-3">Skill coverage</p>
          <p className="text-lg font-semibold tabular-nums">
            {coverage} <span className="text-ink-3">of {SKILLS.length}</span>
          </p>
        </div>
      </div>
      <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-ok transition-[width] duration-700 ease-out" style={{ width: pct(coverage, SKILLS.length) }} />
      </div>

      <div className="relative mt-4 aspect-[56/38] w-full" aria-hidden>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full">
          {PEOPLE.map((p, i) => {
            const active = i < joined;
            const d = curve(p, HUB);
            return (
              <g key={p.id}>
                <path d={d} fill="none" stroke={active ? 'rgb(109 138 246 / 0.7)' : 'rgb(255 255 255 / 0.1)'} strokeWidth="1.5" strokeDasharray={active ? undefined : '4 6'} className="transition-[stroke] duration-500" />
                {active && !reduced && (
                  <circle r="3" fill="#bccbff">
                    <animateMotion dur="2.2s" repeatCount="indefinite" path={d} begin={`${i * 0.3}s`} />
                  </circle>
                )}
              </g>
            );
          })}
          {SKILLS.map((s, i) => {
            const active = covered.has(i);
            const d = curve(HUB, s);
            return (
              <g key={s.name}>
                <path d={d} fill="none" stroke={active ? 'rgb(52 195 143 / 0.6)' : 'rgb(255 255 255 / 0.1)'} strokeWidth="1.5" strokeDasharray={active ? undefined : '4 6'} className="transition-[stroke] duration-500" />
                {active && !reduced && (
                  <circle r="2.5" fill="#9be3c6">
                    <animateMotion dur="2.6s" repeatCount="indefinite" path={d} begin={`${i * 0.25}s`} />
                  </circle>
                )}
              </g>
            );
          })}
        </svg>

        {PEOPLE.map((p, i) => {
          const active = i < joined;
          return (
            <div key={p.id} className="absolute -translate-1/2" style={{ left: pct(p.x, W), top: pct(p.y, H) }}>
              <div className={cn('flex flex-col items-center gap-1 transition-all duration-500', active ? 'scale-100 opacity-100' : 'scale-90 opacity-40')}>
                <span className="relative">
                  {active && <span className="absolute inset-0 animate-ping-soft rounded-full bg-brand-400/40" />}
                  <Avatar name={p.name} id={p.id} size="md" className={cn('relative ring-2', active ? 'ring-brand-300/70' : 'ring-white/10')} />
                </span>
                <span className="hidden text-[11px] whitespace-nowrap text-ink-2 sm:block">{p.name.split(' ')[0]}</span>
              </div>
            </div>
          );
        })}

        <div className="absolute -translate-1/2" style={{ left: pct(HUB.x, W), top: pct(HUB.y, H) }}>
          <span className="absolute -inset-6 rounded-full bg-brand-500/25 blur-xl" />
          <span className="relative grid size-14 place-items-center rounded-2xl bg-brand-500 text-white shadow-[0_10px_30px_-6px_rgb(67_102_241/0.9)] sm:size-16">
            <FolderKanban className="size-6 sm:size-7" />
          </span>
        </div>

        {SKILLS.map((s, i) => {
          const active = covered.has(i);
          return (
            <div key={s.name} className="absolute -translate-1/2" style={{ left: pct(s.x, W), top: pct(s.y, H) }}>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors duration-500 sm:px-2.5 sm:text-[12px]',
                  active ? 'border-ok/35 bg-ok/10 text-[#9be3c6]' : 'border-white/10 bg-surface-2 text-ink-3'
                )}
              >
                {active && <CheckCircle2 className="size-3" />}
                {s.name}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WhySkillBridge() {
  return (
    <section id="about" className="relative scroll-mt-20 py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-line-strong to-transparent" aria-hidden />
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <SectionHeading
            center={false}
            eyebrow="Why SkillBridge"
            title={
              <>
                Teams built on <Accent>skills</Accent>, not on who you happen to know
              </>
            }
            text="Many student and side projects stall because the team is missing a skill nobody noticed. SkillBridge makes the required skills explicit, shows who covers them, and keeps the work visible to everyone."
          />
          <div className="mt-10 grid gap-3 sm:grid-cols-2">
            {REASONS.map((r, i) => (
              <Reveal key={r.title} delay={i * 90}>
                <div
                  onPointerMove={trackPointer}
                  className="spotlight group h-full rounded-2xl border border-white/[0.07] bg-surface/50 p-5 transition-[border-color,transform] duration-300 hover:-translate-y-0.5 hover:border-brand-400/30"
                >
                  <span className="grid size-9 place-items-center rounded-lg bg-brand-500/12 text-brand-300 transition-transform duration-300 group-hover:scale-110">
                    <r.icon className="size-[18px]" />
                  </span>
                  <h3 className="mt-4 text-[15px] font-semibold">{r.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{r.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
        <Reveal delay={150}>
          <CollaborationGraph />
        </Reveal>
      </div>
    </section>
  );
}
