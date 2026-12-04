import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Menu as MenuIcon, X } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { ButtonLink } from '@/components/ui/Button';
import { cn } from '@/components/ui/cn';
import { useAuth } from '@/context/AuthContext';
import { usePresence } from '@/lib/motion';

export const NAV = [
  { href: '#top', id: 'top', label: 'Home' },
  { href: '#how', id: 'how', label: 'How it works' },
  { href: '#features', id: 'features', label: 'Features' },
  { href: '#about', id: 'about', label: 'About' },
];

/** Highlights the nav link of the section currently in the middle of the viewport. */
function useActiveSection(ids: string[]) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [ids]);
  return active;
}

const SECTION_IDS = NAV.map((n) => n.id);

export function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const active = useActiveSection(SECTION_IDS);
  const menu = usePresence(open, 180);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth >= 768 && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled || open ? 'border-b border-white/[0.06] bg-canvas/75 backdrop-blur-xl' : 'border-b border-transparent'
      )}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-5">
        <a href="#top" aria-label="SkillBridge home" className="shrink-0">
          <Logo />
        </a>
        <nav className="mx-auto hidden items-center gap-0.5 rounded-full border border-white/[0.06] bg-white/[0.02] p-1 md:flex" aria-label="Site">
          {NAV.map((n) => (
            <a
              key={n.href}
              href={n.href}
              aria-current={active === n.id ? 'true' : undefined}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-[13.5px] transition-colors duration-200',
                active === n.id ? 'bg-white/[0.07] text-ink' : 'text-ink-2 hover:text-ink'
              )}
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="hidden shrink-0 items-center gap-2 md:flex">
          {user ? (
            <ButtonLink to="/dashboard" icon={<ArrowRight className="size-4" />} className="flex-row-reverse">
              Open dashboard
            </ButtonLink>
          ) : (
            <>
              <Link to="/login" className="rounded-lg px-3 py-2 text-sm font-medium text-ink-2 transition-colors hover:text-ink">
                Log in
              </Link>
              <ButtonLink to="/register">Get started</ButtonLink>
            </>
          )}
        </div>
        <button
          className="ml-auto grid size-10 place-items-center rounded-lg text-ink-2 transition-colors hover:bg-white/[0.05] hover:text-ink md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? 'Close menu' : 'Menu'}
        >
          <span className="relative size-5">
            <MenuIcon className={cn('absolute inset-0 size-5 transition-all duration-200', open ? 'rotate-90 opacity-0' : 'opacity-100')} />
            <X className={cn('absolute inset-0 size-5 transition-all duration-200', open ? 'opacity-100' : '-rotate-90 opacity-0')} />
          </span>
        </button>
      </div>
      {menu.mounted && (
        <div id="site-menu" className={cn('border-t border-white/[0.06] px-5 pt-3 pb-5 md:hidden', menu.closing ? 'animate-drop-out' : 'animate-drop-in')}>
          <nav className="flex flex-col" aria-label="Site">
            {NAV.map((n, i) => (
              <a
                key={n.href}
                href={n.href}
                onClick={() => setOpen(false)}
                className={cn('animate-fade-up rounded-lg px-2 py-2.5 text-[15px]', active === n.id ? 'text-ink' : 'text-ink-2')}
                style={{ animationDelay: `${40 + i * 35}ms` }}
              >
                {n.label}
              </a>
            ))}
          </nav>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {user ? (
              <ButtonLink to="/dashboard" className="col-span-2">
                Open dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="secondary">
                  Log in
                </ButtonLink>
                <ButtonLink to="/register">Get started</ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
