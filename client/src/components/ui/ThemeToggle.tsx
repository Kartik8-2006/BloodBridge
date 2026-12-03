import { Moon, Sun } from 'lucide-react';
import { clsx } from 'clsx';
import { useTheme } from '../../hooks/useTheme';

export function ThemeToggle({ className }: { className?: string }) {
  const { isDark, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={clsx(
        'inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-ink-700 transition hover:bg-ink-100 hover:text-brand-700',
        className,
      )}
    >
      {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}
