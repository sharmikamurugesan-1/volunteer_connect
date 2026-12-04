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
    "inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C9F45A] disabled:opacity-50 disabled:cursor-not-allowed";
  const variants: Record<ButtonVariant, string> = {
    primary: "bg-[#C9F45A] text-[#09180F] hover:bg-[#B6DC51] shadow-sm",
    secondary: "bg-[#183522] text-[#F2F0D9] border border-[rgba(201,244,90,0.22)] hover:bg-[#20462d]",
    outline: "border border-[rgba(201,244,90,0.35)] bg-transparent text-[#F2F0D9] hover:bg-[#183522]",
    ghost: "bg-transparent text-[#C1CBB9] hover:text-[#F2F0D9] hover:bg-[#183522]",
    danger: "bg-red-600 text-white hover:bg-red-700",
  };
  const sizes: Record<ButtonSize, string> = {
    sm: "px-3.5 py-1.5 text-xs",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3.5 text-sm",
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
    live: "bg-[#C9F45A]/15 text-[#C9F45A] border border-[#C9F45A]/35",
    info: "bg-[#183522] text-[#F2F0D9] border border-[rgba(201,244,90,0.25)]",
    warning: "bg-amber-500/15 text-amber-300 border border-amber-500/35",
    danger: "bg-red-500/15 text-red-300 border border-red-500/35",
    neutral: "bg-[#102719] text-[#A6B49D] border border-[rgba(201,244,90,0.16)]",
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09180F]/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[rgba(201,244,90,0.24)] bg-[#102719] text-[#F2F0D9] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[rgba(201,244,90,0.16)] px-5 py-4">
          <h3 className="font-display text-xl font-bold uppercase tracking-wide">{title}</h3>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-[#A6B49D] hover:bg-[#183522] hover:text-[#F2F0D9]"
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
          <div className="font-mono-code text-xs font-semibold uppercase tracking-widest text-[#C9F45A]">{eyebrow}</div>
        )}
        <h2 className="mt-1.5 font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight text-[#F2F0D9]">
          {title}
        </h2>
        {subtitle && <p className="mt-2 max-w-2xl text-sm text-[#C1CBB9]">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
