import { Moon, Sun } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/components/ui/cn';

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const light = theme === 'light';
  return (
    <IconButton label={light ? 'Switch to dark mode' : 'Switch to light mode'} onClick={toggle} className={cn('relative overflow-hidden', className)}>
      <Sun className={cn('absolute size-[18px] transition-all duration-300', light ? 'rotate-0 opacity-100' : '-rotate-90 opacity-0')} aria-hidden />
      <Moon className={cn('absolute size-[18px] transition-all duration-300', light ? 'rotate-90 opacity-0' : 'rotate-0 opacity-100')} aria-hidden />
    </IconButton>
  );
}
