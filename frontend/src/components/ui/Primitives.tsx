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
    "inline-flex items-center justify-center gap-1.5 rounded-[9px] font-bold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70d6c0] disabled:opacity-50 disabled:cursor-not-allowed hover:-translate-y-[1px]";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-gradient-to-br from-[#c5e88a] to-[#d7edaa] text-[#17291f] border border-[#c5e88a] shadow-[0_7px_18px_rgba(190,242,100,0.12)]",
    secondary: "bg-[#183325] text-[#e8f1e5] border border-[rgba(139,205,183,0.14)] hover:border-[rgba(190,242,100,0.45)]",
    outline: "border border-[rgba(139,205,183,0.16)] bg-transparent text-[#e8f1e5] hover:bg-[#143329] hover:border-[rgba(112,214,192,0.4)]",
    ghost: "bg-transparent text-[#b5c9bf] border border-[rgba(139,205,183,0.12)] hover:text-[#e9f2ed] hover:bg-[#143329]",
    danger: "bg-[rgba(233,143,145,0.08)] text-[#ffc2c2] border border-[rgba(233,143,145,0.25)] hover:bg-[rgba(233,143,145,0.16)]",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "px-3 py-1.5 text-[11px]",
    md: "px-3.5 py-2 text-[11px]",
    lg: "px-5 py-2.5 text-xs",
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
    live: "bg-[rgba(112,214,192,0.10)] text-[#70d6c0]",
    info: "bg-[rgba(197,232,138,0.12)] text-[#c5e88a]",
    warning: "bg-[rgba(232,189,131,0.12)] text-[#e8bd83]",
    danger: "bg-[rgba(233,143,145,0.12)] text-[#e98f91]",
    neutral: "bg-[rgba(160,177,162,0.12)] text-[#b9c5b9]",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-extrabold tracking-wide whitespace-nowrap ${tones[tone]} ${className}`}>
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
