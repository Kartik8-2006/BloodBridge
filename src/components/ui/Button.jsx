'use client';
import { Loader2 } from 'lucide-react';
import { clsx } from 'clsx';
const variants = {
    primary: 'bg-brand-600 text-white shadow-glow hover:bg-brand-700 active:bg-brand-800',
    dark: 'bg-ink-800 text-white hover:bg-ink-900',
    outline: 'border border-ink-200 bg-white text-ink-800 hover:bg-ink-50 hover:border-ink-300',
    ghost: 'text-ink-700 hover:bg-ink-100',
    danger: 'bg-white text-brand-700 border border-brand-200 hover:bg-brand-50',
};
const sizes = {
    sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
    md: 'h-11 px-5 text-sm rounded-xl gap-2',
    lg: 'h-13 px-7 text-base rounded-xl gap-2.5',
};
export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }) {
    return (<button {...rest} disabled={disabled || loading} className={clsx('inline-flex items-center justify-center font-semibold transition-all duration-150 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer select-none', variants[variant], sizes[size], className)}>
      {loading ? <Loader2 className="size-4 animate-spin"/> : icon}
      {children}
    </button>);
}
