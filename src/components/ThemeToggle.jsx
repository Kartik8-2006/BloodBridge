'use client';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from './ThemeProvider.jsx';

export function ThemeToggle() {
    const { theme, toggleTheme } = useTheme();
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    const label = `Switch to ${nextTheme} theme`;

    return (
        <button
            type="button"
            onClick={toggleTheme}
            aria-label={label}
            aria-pressed={theme === 'dark'}
            title={label}
            className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-ink-200 text-ink-700 transition hover:bg-ink-100"
        >
            {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </button>
    );
}
