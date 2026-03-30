import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2 } from 'lucide-react';

export const cn = (...inputs) => twMerge(clsx(inputs));

export const Button = React.forwardRef(({ className, variant = "primary", size = "default", isLoading, children, disabled, ...props }, ref) => {
  const baseStyles = "inline-flex items-center justify-center rounded-sm font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-white/50 disabled:opacity-50 disabled:cursor-not-allowed font-sans tracking-wide";
  
  const variants = {
    primary: "bg-[#fafafa] text-[#0a0a0b] hover:bg-[#e4e4e7]",
    secondary: "bg-[var(--color-bg-tertiary)] text-white hover:bg-[#27272a] border border-[var(--color-border-subtle)]",
    ghost: "hover:bg-[var(--color-bg-tertiary)] hover:text-white text-[var(--color-text-secondary)]",
  };
  
  const sizes = {
    default: "h-10 px-5 py-2 text-[13px]",
    sm: "h-8 px-4 text-xs",
    lg: "h-12 px-8 text-[15px]",
    icon: "h-10 w-10",
  };

  return (
    <button
      ref={ref}
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
});
Button.displayName = "Button";
