import React, { useEffect } from "react";
import { X } from "lucide-react";

type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

export function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BEF264] disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-[#BEF264] text-[#070E0A] hover:bg-[#a8df4c]",
    secondary: "bg-[#14261c] text-[#F4F7F2] border border-[rgba(244,247,242,0.1)] hover:bg-[#1a3124]",
    outline: "border border-[rgba(244,247,242,0.14)] bg-transparent text-[#F4F7F2] hover:bg-[#14261c]",
    ghost: "bg-transparent text-[#9BA99E] hover:text-[#F4F7F2] hover:bg-[#14261c]",
    danger: "bg-red-500/15 text-red-300 border border-red-500/30 hover:bg-red-500/25",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "px-3.5 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-6 py-3 text-sm",
  };
  return (
    <button className={`${base} ${variants[variant]} ${sizes[size]} ${className}`} {...props}>
      {children}
    </button>
  );
}

type BadgeTone = "live" | "info" | "warning" | "danger" | "neutral";

export function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  const tones: Record<BadgeTone, string> = {
    live: "bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30",
    info: "bg-[#BEF264]/12 text-[#BEF264] border border-[#BEF264]/25",
    warning: "bg-[#FBBF24]/15 text-[#FBBF24] border border-[#FBBF24]/30",
    danger: "bg-red-500/15 text-red-300 border border-red-500/30",
    neutral: "bg-[#14261c] text-[#9BA99E] border border-[rgba(244,247,242,0.08)]",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#070E0A]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[rgba(244,247,242,0.12)] bg-[#0E1A13] text-[#F4F7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(244,247,242,0.08)] px-5 py-4">
          <h3 className="text-base font-bold text-[#F4F7F2]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#9BA99E] hover:bg-[#14261c] hover:text-[#F4F7F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="text-xs font-semibold uppercase tracking-wider text-[#BEF264]">{eyebrow}</div>
        )}
        <h2 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">
          {title}
        </h2>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-[#9BA99E]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
