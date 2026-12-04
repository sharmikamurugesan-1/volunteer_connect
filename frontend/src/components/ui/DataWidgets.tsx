import React from "react";
import { AlertTriangle, Search } from "lucide-react";
import { AnimatedCounter } from "@/components/MotionPrimitives";
import { Badge, Button, Modal } from "@/components/ui/Primitives";

export function MetricWidget({
  label,
  value,
  decimals = 0,
  suffix = "",
  sublabel,
  icon,
  accent = "lime",
}: {
  label: string;
  value: number | string;
  decimals?: number;
  suffix?: string;
  sublabel?: string;
  icon?: React.ReactNode;
  accent?: "lime" | "ivory" | "amber";
}) {
  const valueColor =
    accent === "lime" ? "text-[#C9F45A]" : accent === "amber" ? "text-amber-300" : "text-[#F2F0D9]";

  return (
    <div className="group rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 transition-all hover:border-[rgba(201,244,90,0.35)] hover:-translate-y-0.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#C1CBB9]">{label}</span>
        {icon && (
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#183522] text-[#C9F45A] border border-[rgba(201,244,90,0.18)]">
            {icon}
          </span>
        )}
      </div>
      <div className={`mt-2 font-mono-code text-2xl font-bold tracking-tight ${valueColor}`}>
        {typeof value === "number" ? (
          <AnimatedCounter value={value} decimals={decimals} suffix={suffix} />
        ) : (
          value
        )}
      </div>
      {sublabel && <div className="mt-1 text-[11px] text-[#A6B49D]">{sublabel}</div>}
    </div>
  );
}

export function CapacityIndicator({
  confirmed,
  capacity,
  isOverCapacity = false,
}: {
  confirmed: number;
  capacity: number;
  isOverCapacity?: boolean;
}) {
  const pct = Math.min(100, Math.round((confirmed / Math.max(1, capacity)) * 100));
  const isFull = confirmed >= capacity;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-mono-code text-[#C1CBB9]">
          {confirmed}/{capacity} slots
        </span>
        <span
          className={`font-mono-code text-[11px] font-semibold ${
            isOverCapacity ? "text-amber-300" : isFull ? "text-[#C9F45A]" : "text-[#A6B49D]"
          }`}
        >
          {isOverCapacity ? "CP-5 OVER" : isFull ? "FULL" : `${pct}%`}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-[#09180F] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isOverCapacity ? "bg-amber-400" : isFull ? "bg-[#B6DC51]" : "bg-[#C9F45A]"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const upper = status.toUpperCase();
  if (["CONFIRMED", "CHECKED_IN", "COMPLETED", "PUBLISHED", "APPROVED", "SUCCESS", "CONNECTED"].includes(upper)) {
    return <Badge tone="live">{status}</Badge>;
  }
  if (["PENDING", "EXPECTED", "WARNING", "RECONNECTING", "CP5_OVER_CAPACITY"].includes(upper)) {
    return <Badge tone="warning">{status}</Badge>;
  }
  if (["NO_SHOW", "REJECTED", "CANCELLED", "SUSPENDED", "URGENT", "DISCONNECTED"].includes(upper)) {
    return <Badge tone="danger">{status}</Badge>;
  }
  return <Badge tone="neutral">{status}</Badge>;
}

export interface TimelineEntry {
  id?: string;
  title: string;
  subtitle?: string;
  timestamp: string;
  tone?: "live" | "warning" | "neutral";
}

export function ActivityTimeline({ items }: { items: TimelineEntry[] }) {
  if (!items.length) {
    return <div className="text-xs text-[#A6B49D]">No recent activity recorded.</div>;
  }

  return (
    <ol className="relative border-l border-[rgba(201,244,90,0.2)] ml-2 space-y-4">
      {items.map((item, idx) => {
        const dotColor =
          item.tone === "warning"
            ? "bg-amber-400"
            : item.tone === "neutral"
            ? "bg-[#A6B49D]"
            : "bg-[#C9F45A]";
        return (
          <li key={item.id ?? `${item.title}-${idx}`} className="pl-4 relative">
            <span className={`absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ${dotColor}`} />
            <div className="flex items-start justify-between gap-2">
              <div className="text-xs font-semibold text-[#F2F0D9]">{item.title}</div>
              <span className="font-mono-code text-[10px] text-[#A6B49D] shrink-0">{item.timestamp}</span>
            </div>
            {item.subtitle && <div className="mt-0.5 text-[11px] text-[#C1CBB9]">{item.subtitle}</div>}
          </li>
        );
      })}
    </ol>
  );
}

export function SearchFilterBar({
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  children,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-3.5">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#A6B49D]" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="w-full rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] pl-9 pr-3 py-2 text-sm text-[#F2F0D9] placeholder:text-[#A6B49D]/70 focus:border-[#C9F45A] focus:outline-none"
        />
      </div>
      {children}
    </div>
  );
}

export function ConfirmationDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger = false,
  isPending = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  isPending?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] p-3.5 text-sm text-[#C1CBB9]">
          <AlertTriangle className={`h-5 w-5 shrink-0 mt-0.5 ${danger ? "text-red-400" : "text-amber-300"}`} />
          <span>{message}</span>
        </div>
        <div className="flex justify-end gap-2.5">
          <Button variant="ghost" size="sm" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "primary"} size="sm" onClick={onConfirm} disabled={isPending}>
            {isPending ? "Processing..." : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-16 w-full animate-pulse rounded-xl border border-[rgba(201,244,90,0.1)] bg-[#102719]"
        />
      ))}
    </div>
  );
}
