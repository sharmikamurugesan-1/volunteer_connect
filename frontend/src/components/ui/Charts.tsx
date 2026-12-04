import React, { useState } from "react";
import { EmptyState, LoadingState } from "@/components/StatusStates";

export function ChartPanel({
  title,
  subtitle,
  action,
  isLoading,
  isError,
  isEmpty,
  emptyTitle = "No chart data available",
  emptyDescription = "Data will appear here once records are available.",
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  isLoading?: boolean;
  isError?: boolean;
  isEmpty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-[rgba(201,244,90,0.16)] bg-[#102719] p-5 flex flex-col ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F2F0D9] tracking-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#A6B49D]">{subtitle}</p>}
        </div>
        {action}
      </div>

      <div className="flex-1 min-h-[180px] flex flex-col justify-center">
        {isLoading ? (
          <LoadingState label="Loading chart..." />
        ) : isError ? (
          <EmptyState title="Unable to load chart" description="Please verify API connectivity." />
        ) : isEmpty ? (
          <EmptyState title={emptyTitle} description={emptyDescription} />
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export interface LineChartPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export function InteractiveLineChart({
  data,
  unit = "",
  primaryLabel = "Value",
  height = 190,
}: {
  data: LineChartPoint[];
  unit?: string;
  primaryLabel?: string;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 520;
  const padX = 32;
  const padY = 20;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  const coords = data.map((d, i) => {
    const x = padX + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const y = padY + plotH - (d.value / maxVal) * plotH;
    return { x, y, ...d };
  });

  const pathD = coords.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`;

  const active = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`${primaryLabel} line chart`}
      >
        <defs>
          <linearGradient id="vcLineArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#C9F45A" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#C9F45A" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(201,244,90,0.1)"
                strokeDasharray="3 3"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-[#A6B49D] text-[9px] font-mono-code"
              >
                {Math.round(maxVal * t)}
              </text>
            </g>
          );
        })}

        <path d={areaD} fill="url(#vcLineArea)" />
        <path d={pathD} fill="none" stroke="#C9F45A" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

        {active && (
          <line
            x1={active.x}
            y1={padY}
            x2={active.x}
            y2={padY + plotH}
            stroke="rgba(201,244,90,0.45)"
            strokeDasharray="3 3"
          />
        )}

        {coords.map((p, i) => (
          <g
            key={`${p.label}-${i}`}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={hoverIdx === i ? 6 : 3.5}
              fill={hoverIdx === i ? "#C9F45A" : "#09180F"}
              stroke="#C9F45A"
              strokeWidth="2"
            />
            <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
            <text
              x={p.x}
              y={height - 4}
              textAnchor="middle"
              className="fill-[#A6B49D] text-[9px] font-mono-code"
            >
              {p.label.slice(0, 8)}
            </text>
          </g>
        ))}
      </svg>

      {active && (
        <div
          className="pointer-events-none absolute top-1 right-2 rounded-lg border border-[rgba(201,244,90,0.3)] bg-[#09180F]/95 px-2.5 py-1.5 text-xs shadow-lg"
        >
          <div className="font-mono-code text-[10px] text-[#A6B49D]">{active.label}</div>
          <div className="font-mono-code font-bold text-[#C9F45A]">
            {active.value}
            {unit} <span className="text-[#F2F0D9] font-normal">{primaryLabel}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export interface BarChartItem {
  label: string;
  value: number;
  max?: number;
  tone?: "lime" | "amber" | "sage" | "red";
  meta?: string;
}

export function InteractiveBarChart({
  data,
  unit = "",
}: {
  data: BarChartItem[];
  unit?: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data.length) return null;

  const maxVal = Math.max(1, ...data.map((d) => d.max ?? d.value));

  const toneClass = (tone?: BarChartItem["tone"]) => {
    if (tone === "amber") return "bg-amber-400";
    if (tone === "red") return "bg-red-400";
    if (tone === "sage") return "bg-[#A6B49D]";
    return "bg-[#C9F45A]";
  };

  return (
    <div className="space-y-3">
      {data.map((item, i) => {
        const pct = Math.min(100, Math.round((item.value / (item.max ?? maxVal)) * 100));
        return (
          <div
            key={`${item.label}-${i}`}
            onMouseEnter={() => setHoverIdx(i)}
            onMouseLeave={() => setHoverIdx(null)}
            className={`rounded-lg p-1.5 transition-colors ${
              hoverIdx === i ? "bg-[#183522]/80" : ""
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-[#F2F0D9] truncate">{item.label}</span>
              <span className="font-mono-code text-[#C9F45A] shrink-0">
                {item.value}
                {item.max !== undefined ? `/${item.max}` : unit}
                {item.meta ? <span className="ml-1.5 text-[#A6B49D]">{item.meta}</span> : null}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#09180F] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${toneClass(item.tone)}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

export function InteractiveDonutChart({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: DonutSegment[];
  centerLabel: string;
  centerValue: string | number;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;

  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative h-36 w-36 shrink-0">
        <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90" role="img" aria-label={centerLabel}>
          <circle cx="70" cy="70" r={radius} fill="none" stroke="#09180F" strokeWidth="16" />
          {total > 0 &&
            segments.map((seg, i) => {
              const frac = seg.value / total;
              const dash = frac * circumference;
              const offset = -cumulative * circumference;
              cumulative += frac;
              return (
                <circle
                  key={seg.label}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={activeIdx === i ? 19 : 16}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setActiveIdx(i)}
                  onMouseLeave={() => setActiveIdx(null)}
                  className="transition-all duration-200 cursor-pointer"
                />
              );
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono-code text-xl font-bold text-[#F2F0D9]">
            {activeIdx !== null ? segments[activeIdx]?.value ?? centerValue : centerValue}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-[#A6B49D] max-w-[80px] truncate">
            {activeIdx !== null ? segments[activeIdx]?.label : centerLabel}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.map((seg, i) => {
          const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
          return (
            <div
              key={seg.label}
              onMouseEnter={() => setActiveIdx(i)}
              onMouseLeave={() => setActiveIdx(null)}
              className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                activeIdx === i ? "bg-[#183522]" : "bg-[#09180F]/60"
              }`}
            >
              <span className="flex items-center gap-2 text-[#F2F0D9]">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: seg.color }} />
                {seg.label}
              </span>
              <span className="font-mono-code text-[#C1CBB9]">
                {seg.value} <span className="text-[#A6B49D]">({pct}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
