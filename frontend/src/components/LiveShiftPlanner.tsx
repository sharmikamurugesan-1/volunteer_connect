import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertTriangle, Calendar as CalendarIcon, CheckCircle2, Clock, Radio, Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { EmptyState, LoadingState } from "@/components/StatusStates";
import type { EventItem, PaginatedResponse, ShiftConflictResult, ShiftItem, SignupItem, ZoneItem } from "@/types/domain";

export function LiveShiftPlanner({
  mode = "app",
  fixedEventId,
}: {
  mode?: "public-preview" | "app";
  fixedEventId?: string;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [view, setView] = useState<"week" | "month">("week");
  const [selectedEventId, setSelectedEventId] = useState<string>(fixedEventId || "");
  const [selectedZoneId, setSelectedZoneId] = useState<string>("");
  const [activeShift, setActiveShift] = useState<ShiftItem | null>(null);

  const { data: eventsData } = useQuery({
    queryKey: ["planner-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });

  const { data: zonesData } = useQuery({
    queryKey: ["planner-zones", selectedEventId],
    queryFn: async () =>
      (await api.get<PaginatedResponse<ZoneItem>>("/zones/", { params: selectedEventId ? { event: selectedEventId } : {} })).data,
  });

  const { data: shiftsData, isLoading } = useQuery({
    queryKey: ["planner-shifts", selectedEventId, selectedZoneId],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<ShiftItem>>("/shifts/", {
          params: {
            event: selectedEventId || undefined,
            zone: selectedZoneId || undefined,
          },
        })
      ).data,
  });

  const { data: mySignupsData } = useQuery({
    queryKey: ["my-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
    enabled: !!user && user.role === "VOLUNTEER",
  });

  const { data: conflictInfo } = useQuery({
    queryKey: ["shift-conflict", activeShift?.id],
    queryFn: async () => (await api.get<ShiftConflictResult>(`/signups/check-conflict/${activeShift!.id}/`)).data,
    enabled: !!activeShift && !!user && user.role === "VOLUNTEER",
  });

  const signupMutation = useMutation({
    mutationFn: async (shiftId: string) =>
      (
        await api.post(
          "/signups/",
          { shift: shiftId },
          { headers: { "Idempotency-Key": `planner-${shiftId}-${Date.now()}` } }
        )
      ).data,
    onSuccess: () => {
      toast.success("Shift confirmed in Live Shift Planner.");
      queryClient.invalidateQueries({ queryKey: ["planner-shifts"] });
      queryClient.invalidateQueries({ queryKey: ["my-signups"] });
      queryClient.invalidateQueries({ queryKey: ["shift-conflict"] });
      setActiveShift(null);
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const withdrawMutation = useMutation({
    mutationFn: async (signupId: string) => (await api.post(`/signups/${signupId}/withdraw/`)).data,
    onSuccess: () => {
      toast.success("Withdrawn from shift.");
      queryClient.invalidateQueries({ queryKey: ["planner-shifts"] });
      queryClient.invalidateQueries({ queryKey: ["my-signups"] });
      setActiveShift(null);
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const waitlistMutation = useMutation({
    mutationFn: async (shiftId: string) => (await api.post("/signups/waitlist/", { shift: shiftId })).data,
    onSuccess: () => {
      toast.success("Added to shift waitlist. You will be notified if a slot opens.");
      queryClient.invalidateQueries({ queryKey: ["planner-shifts"] });
      setActiveShift(null);
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const adjustCapacityMutation = useMutation({
    mutationFn: async ({ id, newCapacity }: { id: string; newCapacity: number }) =>
      (await api.patch(`/shifts/${id}/`, { capacity: newCapacity })).data,
    onSuccess: (updated: ShiftItem) => {
      toast.success(
        updated.is_over_capacity
          ? `CP-5 Over-Capacity Active (${updated.confirmed_count}/${updated.capacity} preserved).`
          : `Capacity updated to ${updated.capacity}.`
      );
      setActiveShift(updated);
      queryClient.invalidateQueries({ queryKey: ["planner-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const shifts = shiftsData?.results ?? [];
  const confirmedByShift = useMemo(() => {
    const map = new Map<string, SignupItem>();
    for (const s of mySignupsData?.results ?? []) {
      if (s.status === "CONFIRMED") map.set(s.shift, s);
    }
    return map;
  }, [mySignupsData]);

  // Group shifts by date string for Week / Month grid
  const groupedDays = useMemo(() => {
    const groups = new Map<string, ShiftItem[]>();
    for (const sh of shifts) {
      const dayKey = new Date(sh.start_at).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      });
      const list = groups.get(dayKey) ?? [];
      list.push(sh);
      groups.set(dayKey, list);
    }
    return Array.from(groups.entries());
  }, [shifts]);

  const activeSignup = activeShift ? confirmedByShift.get(activeShift.id) : undefined;

  return (
    <div className="rounded-2xl border border-[rgba(201,244,90,0.18)] bg-[#102719] p-4 sm:p-6 text-[#F2F0D9]">
      {/* Planner Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-[rgba(201,244,90,0.16)]">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="live">
            <Radio className="h-3 w-3" />
            {mode === "public-preview" ? "Live API Preview" : "Live Shift Planner"}
          </Badge>
          <span className="text-xs text-[#C1CBB9]">
            {shifts.length} shifts • Real-time capacity & overlap protection
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!fixedEventId && (
            <select
              aria-label="Filter by Event"
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setSelectedZoneId("");
              }}
              className="rounded-lg border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-1.5 text-xs text-[#F2F0D9]"
            >
              <option value="">All Events</option>
              {(eventsData?.results ?? []).map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.event_code} — {ev.title}</option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by Zone"
            value={selectedZoneId}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            className="rounded-lg border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-1.5 text-xs text-[#F2F0D9]"
          >
            <option value="">All Zones</option>
            {(zonesData?.results ?? []).map((z) => (
              <option key={z.id} value={z.id}>{z.zone_code} — {z.name}</option>
            ))}
          </select>

          <div className="inline-flex rounded-full border border-[rgba(201,244,90,0.2)] bg-[#09180F] p-0.5 text-xs">
            <button
              onClick={() => setView("week")}
              className={`rounded-full px-3.5 py-1 font-semibold ${view === "week" ? "bg-[#C9F45A] text-[#09180F]" : "text-[#C1CBB9]"}`}
            >
              Week
            </button>
            <button
              onClick={() => setView("month")}
              className={`rounded-full px-3.5 py-1 font-semibold ${view === "month" ? "bg-[#C9F45A] text-[#09180F]" : "text-[#C1CBB9]"}`}
            >
              Month
            </button>
          </div>
        </div>
      </div>

      {/* Schedule Grid */}
      <div className="mt-5">
        {isLoading ? (
          <LoadingState label="Loading live shift schedule..." />
        ) : groupedDays.length === 0 ? (
          <EmptyState title="No shifts scheduled" description="Adjust event or zone filters to view published shifts." />
        ) : (
          <div className={view === "week" ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "grid gap-3 sm:grid-cols-2 lg:grid-cols-4"}>
            {groupedDays.map(([dayLabel, dayShifts]) => (
              <div key={dayLabel} className="rounded-xl border border-[rgba(201,244,90,0.16)] bg-[#09180F] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between border-b border-[rgba(201,244,90,0.12)] pb-2">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#F2F0D9]">
                    <CalendarIcon className="h-3.5 w-3.5 text-[#C9F45A]" />
                    {dayLabel}
                  </span>
                  <span className="font-mono-code text-[11px] text-[#A6B49D]">{dayShifts.length} slots</span>
                </div>

                <div className="space-y-2">
                  {dayShifts.map((sh) => {
                    const pct = Math.min(100, Math.round((sh.confirmed_count / Math.max(1, sh.capacity)) * 100));
                    const isMine = confirmedByShift.has(sh.id);
                    return (
                      <button
                        key={sh.id}
                        onClick={() => setActiveShift(sh)}
                        className={`w-full text-left rounded-lg border p-3 transition-all hover:border-[#C9F45A] ${
                          isMine
                            ? "border-[#C9F45A]/60 bg-[#183522]"
                            : sh.is_over_capacity
                            ? "border-amber-500/50 bg-amber-500/10"
                            : "border-[rgba(201,244,90,0.14)] bg-[#102719]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono-code text-[11px] text-[#C9F45A]">{sh.shift_code}</span>
                          {isMine ? (
                            <Badge tone="live"><CheckCircle2 className="h-3 w-3" /> Confirmed</Badge>
                          ) : sh.is_over_capacity ? (
                            <Badge tone="warning"><AlertTriangle className="h-3 w-3" /> Over Cap</Badge>
                          ) : sh.vacancies === 0 ? (
                            <Badge tone="danger">Full</Badge>
                          ) : (
                            <Badge tone="info">{sh.vacancies} open</Badge>
                          )}
                        </div>
                        <div className="mt-1.5 text-sm font-semibold text-[#F2F0D9] truncate">{sh.title}</div>
                        <div className="text-[11px] text-[#A6B49D] truncate">{sh.zone_name}</div>
                        <div className="mt-2 flex items-center justify-between text-[11px] text-[#C1CBB9]">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3 text-[#A6B49D]" />
                            {new Date(sh.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}–
                            {new Date(sh.end_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                          <span className="font-mono-code">{sh.confirmed_count}/{sh.capacity}</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full rounded-full bg-[#183522] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${sh.is_over_capacity ? "bg-amber-400" : "bg-[#C9F45A]"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Shift Detail Panel Modal */}
      <Modal
        open={!!activeShift}
        onClose={() => setActiveShift(null)}
        title={activeShift ? `${activeShift.shift_code} — ${activeShift.title}` : "Shift Details"}
      >
        {activeShift && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] p-3 text-xs">
              <div>
                <span className="text-[var(--text-secondary)]">Event</span>
                <div className="font-semibold mt-0.5">{activeShift.event_title}</div>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Zone</span>
                <div className="font-semibold mt-0.5">{activeShift.zone_name}</div>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Schedule</span>
                <div className="font-semibold mt-0.5">
                  {new Date(activeShift.start_at).toLocaleString()}
                </div>
              </div>
              <div>
                <span className="text-[var(--text-secondary)]">Headcount</span>
                <div className="font-mono-code font-semibold mt-0.5 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  {activeShift.confirmed_count} / {activeShift.capacity} ({activeShift.vacancies} vacancies)
                </div>
              </div>
            </div>

            {activeShift.is_over_capacity && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-600 dark:text-amber-300">
                <strong>CP-5 Over-Capacity Notice:</strong> Capacity was reduced below confirmed count. Existing signups are preserved; new signups are blocked.
              </div>
            )}

            {user?.role === "VOLUNTEER" && conflictInfo && !activeSignup && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  conflictInfo.has_overlap
                    ? "border-red-500/40 bg-red-500/10 text-red-300"
                    : "border-[#C9F45A]/35 bg-[#183522] text-[#C9F45A]"
                }`}
              >
                {conflictInfo.has_overlap
                  ? `Conflict Warning: Overlaps with your confirmed shift ${conflictInfo.conflicting_shift_code}.`
                  : conflictInfo.is_full
                  ? "This shift is currently at full capacity."
                  : "No schedule conflicts detected. Eligible for signup."}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {user?.role === "VOLUNTEER" && (
                activeSignup ? (
                  <Button
                    variant="danger"
                    size="sm"
                    disabled={withdrawMutation.isPending}
                    onClick={() => withdrawMutation.mutate(activeSignup.id)}
                  >
                    Withdraw Registration
                  </Button>
                ) : activeShift.vacancies === 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={waitlistMutation.isPending}
                    onClick={() => waitlistMutation.mutate(activeShift.id)}
                  >
                    {waitlistMutation.isPending ? "Joining..." : "Join Waitlist"}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={signupMutation.isPending || conflictInfo?.has_overlap}
                    onClick={() => signupMutation.mutate(activeShift.id)}
                  >
                    Confirm Sign Up
                  </Button>
                )
              )}

              {(user?.role === "ORGANIZER" || user?.role === "ADMINISTRATOR") && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={adjustCapacityMutation.isPending || activeShift.capacity <= 1}
                    onClick={() => adjustCapacityMutation.mutate({ id: activeShift.id, newCapacity: activeShift.capacity - 1 })}
                  >
                    Capacity -1
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={adjustCapacityMutation.isPending}
                    onClick={() => adjustCapacityMutation.mutate({ id: activeShift.id, newCapacity: activeShift.capacity + 1 })}
                  >
                    Capacity +1
                  </Button>
                </>
              )}

              <Button variant="ghost" size="sm" onClick={() => setActiveShift(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
