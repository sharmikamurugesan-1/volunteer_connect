import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, Clock, Plus, Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { CapacityIndicator, ConfirmationDialog, LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { EventItem, PaginatedResponse, ShiftConflictResult, ShiftItem, SignupItem, ZoneItem } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ShiftsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === "ORGANIZER" || user?.role === "ADMINISTRATOR";
  const isVolunteer = user?.role === "VOLUNTEER";

  const [view, setView] = useState<"week" | "list">("week");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [activeShift, setActiveShift] = useState<ShiftItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<SignupItem | null>(null);

  // Create Shift Modal state (Organizers / Admins)
  const [createOpen, setCreateOpen] = useState(false);
  const [newEventId, setNewEventId] = useState("");
  const [newZoneId, setNewZoneId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newCapacity, setNewCapacity] = useState(5);
  const [newStartAt, setNewStartAt] = useState("");
  const [newEndAt, setNewEndAt] = useState("");

  const { data: eventsData } = useQuery({
    queryKey: ["app-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
  });

  const { data: zonesData } = useQuery({
    queryKey: ["app-zones", selectedEventId || newEventId],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<ZoneItem>>("/zones/", {
          params: selectedEventId || newEventId ? { event: selectedEventId || newEventId } : {},
        })
      ).data,
  });

  const { data: shiftsData, isLoading } = useQuery({
    queryKey: ["app-shifts", selectedEventId, selectedZoneId],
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
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
    enabled: isVolunteer,
  });

  const { data: conflictInfo } = useQuery({
    queryKey: ["shift-conflict", activeShift?.id],
    queryFn: async () => (await api.get<ShiftConflictResult>(`/signups/check-conflict/${activeShift!.id}/`)).data,
    enabled: !!activeShift && isVolunteer,
  });

  const bookShift = useMutation({
    mutationFn: async (shiftId: string) =>
      (
        await api.post(
          "/signups/",
          { shift: shiftId },
          { headers: { "Idempotency-Key": `shift-${shiftId}-${Date.now()}` } }
        )
      ).data,
    onSuccess: () => {
      toast.success("Shift booked! Added to your schedule.");
      setActiveShift(null);
      queryClient.invalidateQueries({ queryKey: ["app-shifts"] });
      queryClient.invalidateQueries({ queryKey: ["app-signups"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const cancelBooking = useMutation({
    mutationFn: async (signupId: string) => (await api.post(`/signups/${signupId}/withdraw/`)).data,
    onSuccess: () => {
      toast.success("Booking cancelled.");
      setCancelTarget(null);
      setActiveShift(null);
      queryClient.invalidateQueries({ queryKey: ["app-shifts"] });
      queryClient.invalidateQueries({ queryKey: ["app-signups"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const joinWaitlist = useMutation({
    mutationFn: async (shiftId: string) => (await api.post("/signups/waitlist/", { shift: shiftId })).data,
    onSuccess: () => {
      toast.success("Added to waitlist. We will notify you if a place opens.");
      setActiveShift(null);
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const createShift = useMutation({
    mutationFn: async () =>
      (
        await api.post("/shifts/", {
          event: newEventId,
          zone: newZoneId,
          title: newTitle,
          capacity: Number(newCapacity),
          start_at: new Date(newStartAt).toISOString(),
          end_at: new Date(newEndAt).toISOString(),
          status: "PUBLISHED",
        })
      ).data,
    onSuccess: () => {
      toast.success("Shift added to schedule.");
      setCreateOpen(false);
      setNewTitle("");
      queryClient.invalidateQueries({ queryKey: ["app-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const adjustCapacity = useMutation({
    mutationFn: async ({ id, capacity }: { id: string; capacity: number }) =>
      (await api.patch(`/shifts/${id}/`, { capacity })).data,
    onSuccess: (updated: ShiftItem) => {
      toast.success(`Available places updated (${updated.confirmed_count}/${updated.capacity}).`);
      setActiveShift(updated);
      queryClient.invalidateQueries({ queryKey: ["app-shifts"] });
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

  // Calendex-style weekday columns (Mon–Sun)
  const weekColumns = useMemo(() => {
    const map = new Map<string, ShiftItem[]>();
    for (const day of WEEKDAYS) map.set(day, []);
    for (const sh of shifts) {
      const jsDay = new Date(sh.start_at).getDay(); // 0=Sun..6=Sat
      const key = WEEKDAYS[jsDay === 0 ? 6 : jsDay - 1];
      map.get(key)!.push(sh);
    }
    return WEEKDAYS.map((day) => ({ day, items: map.get(day) ?? [] }));
  }, [shifts]);

  const activeSignup = activeShift ? confirmedByShift.get(activeShift.id) : undefined;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Header Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">Shifts & Schedule</h1>
          <p className="mt-1 text-sm text-[#9BA99E]">
            Browse weekly shifts, check available places, and manage your bookings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by event"
            value={selectedEventId}
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setSelectedZoneId("");
            }}
            className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] px-3 py-2 text-xs text-[#F4F7F2]"
          >
            <option value="">All Events</option>
            {(eventsData?.results ?? []).map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by zone"
            value={selectedZoneId}
            onChange={(e) => setSelectedZoneId(e.target.value)}
            className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] px-3 py-2 text-xs text-[#F4F7F2]"
          >
            <option value="">All Zones</option>
            {(zonesData?.results ?? []).map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setView("week")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                view === "week" ? "bg-[#BEF264] text-[#070E0A]" : "text-[#9BA99E] hover:text-[#F4F7F2]"
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`rounded-lg px-3 py-1.5 font-semibold ${
                view === "list" ? "bg-[#BEF264] text-[#070E0A]" : "text-[#9BA99E] hover:text-[#F4F7F2]"
              }`}
            >
              List
            </button>
          </div>

          {canManage && (
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Add Shift
            </Button>
          )}
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-xs text-[#9BA99E]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#BEF264]" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]" /> Booked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]" /> Full
        </span>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : shifts.length === 0 ? (
        <EmptyState title="No shifts scheduled" description="Try selecting a different event or zone." />
      ) : view === "week" ? (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] overflow-hidden">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-[rgba(244,247,242,0.08)]">
            {weekColumns.map(({ day, items }) => (
              <div key={day} className="min-h-[260px] flex flex-col">
                <div className="px-3.5 py-2.5 border-b border-[rgba(244,247,242,0.08)] flex items-center justify-between bg-[#070E0A]/40">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#F4F7F2]">{day}</span>
                  <span className="text-[11px] text-[#9BA99E]">{items.length}</span>
                </div>
                <div className="p-2.5 space-y-2.5 flex-1">
                  {items.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-[11px] text-[#9BA99E]/40 py-6">
                      No shifts
                    </div>
                  ) : (
                    items.map((sh) => {
                      const isBooked = confirmedByShift.has(sh.id);
                      const isFull = sh.vacancies === 0;
                      const accentBar = isBooked
                        ? "border-l-[#34D399] bg-[#34D399]/10"
                        : isFull
                        ? "border-l-[#FBBF24] bg-[#FBBF24]/10"
                        : "border-l-[#BEF264] bg-[#14261c]";
                      return (
                        <button
                          key={sh.id}
                          type="button"
                          onClick={() => setActiveShift(sh)}
                          className={`w-full text-left rounded-xl border border-[rgba(244,247,242,0.08)] border-l-4 p-3 transition-colors hover:border-[rgba(190,242,100,0.4)] ${accentBar}`}
                        >
                          <div className="text-xs font-bold text-[#F4F7F2] line-clamp-1">{sh.title}</div>
                          <div className="mt-1 text-[11px] text-[#9BA99E]">
                            {new Date(sh.start_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} –{" "}
                            {new Date(sh.end_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                          <div className="mt-1.5 text-[11px] text-[#9BA99E] truncate">{sh.zone_name}</div>
                          <div className="mt-2 flex items-center justify-between text-[11px]">
                            <span className={isBooked ? "text-[#34D399] font-semibold" : "text-[#BEF264] font-semibold"}>
                              {isBooked ? "Booked" : isFull ? "Full" : `${sh.vacancies} places`}
                            </span>
                            <span className="font-mono-code text-[#9BA99E]">
                              {sh.confirmed_count}/{sh.capacity}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shifts.map((sh) => {
            const isBooked = confirmedByShift.has(sh.id);
            return (
              <div
                key={sh.id}
                className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#9BA99E]">{sh.zone_name}</span>
                    {isBooked ? (
                      <Badge tone="live">Booked</Badge>
                    ) : sh.vacancies === 0 ? (
                      <Badge tone="warning">Full</Badge>
                    ) : (
                      <Badge tone="info">{sh.vacancies} places</Badge>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#F4F7F2]">{sh.title}</h3>
                  <div className="text-xs text-[#9BA99E]">{sh.event_title}</div>
                  <div className="text-xs text-[#9BA99E] flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#BEF264]" />
                    {new Date(sh.start_at).toLocaleString()}
                  </div>
                </div>
                <div className="space-y-3 pt-3 border-t border-[rgba(244,247,242,0.06)]">
                  <CapacityIndicator confirmed={sh.confirmed_count} capacity={sh.capacity} isOverCapacity={sh.is_over_capacity} />
                  <Button size="sm" variant={isBooked ? "outline" : "primary"} className="w-full" onClick={() => setActiveShift(sh)}>
                    {isBooked ? "Manage Booking" : "View & Book"}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Shift Detail Modal */}
      <Modal
        open={!!activeShift}
        onClose={() => setActiveShift(null)}
        title={activeShift?.title ?? "Shift Details"}
      >
        {activeShift && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#070E0A] p-4 border border-[rgba(244,247,242,0.08)] text-xs">
              <div>
                <span className="text-[#9BA99E]">Event</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">{activeShift.event_title}</div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Zone</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">{activeShift.zone_name}</div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Time</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">
                  {new Date(activeShift.start_at).toLocaleString()}
                </div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Places</span>
                <div className="mt-0.5 font-semibold text-[#BEF264] flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {activeShift.confirmed_count} / {activeShift.capacity} booked
                </div>
              </div>
            </div>

            {isVolunteer && conflictInfo && !activeSignup && (
              <div
                className={`rounded-xl border p-3 text-xs ${
                  conflictInfo.has_overlap
                    ? "border-red-500/30 bg-red-500/10 text-red-300"
                    : "border-[#34D399]/30 bg-[#34D399]/10 text-[#34D399]"
                }`}
              >
                {conflictInfo.has_overlap
                  ? "This shift overlaps with another shift on your schedule."
                  : conflictInfo.is_full
                  ? "All places are currently booked."
                  : "No schedule conflicts. Ready to book."}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {isVolunteer &&
                (activeSignup ? (
                  <Button variant="danger" size="sm" onClick={() => setCancelTarget(activeSignup)}>
                    Cancel Booking
                  </Button>
                ) : activeShift.vacancies === 0 ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={joinWaitlist.isPending}
                    onClick={() => joinWaitlist.mutate(activeShift.id)}
                  >
                    Join Waitlist
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    disabled={bookShift.isPending || conflictInfo?.has_overlap}
                    onClick={() => bookShift.mutate(activeShift.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Book a Shift
                  </Button>
                ))}

              {canManage && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={adjustCapacity.isPending || activeShift.capacity <= 1}
                    onClick={() => adjustCapacity.mutate({ id: activeShift.id, capacity: activeShift.capacity - 1 })}
                  >
                    -1 Place
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={adjustCapacity.isPending}
                    onClick={() => adjustCapacity.mutate({ id: activeShift.id, capacity: activeShift.capacity + 1 })}
                  >
                    +1 Place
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

      <ConfirmationDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelBooking.mutate(cancelTarget.id)}
        title="Cancel Shift Booking"
        message={`Are you sure you want to cancel your booking for "${cancelTarget?.shift_title}"? Your place will be opened for other volunteers.`}
        confirmLabel="Cancel Booking"
        danger
        isPending={cancelBooking.isPending}
      />

      {/* Create Shift Modal (Organizers / Admins) */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add New Shift">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BA99E] mb-1">Event</label>
              <select
                value={newEventId}
                onChange={(e) => {
                  setNewEventId(e.target.value);
                  setNewZoneId("");
                }}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-xs text-[#F4F7F2]"
              >
                <option value="">Select event</option>
                {(eventsData?.results ?? []).map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BA99E] mb-1">Zone</label>
              <select
                value={newZoneId}
                onChange={(e) => setNewZoneId(e.target.value)}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-xs text-[#F4F7F2]"
              >
                <option value="">Select zone</option>
                {(zonesData?.results ?? []).map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs text-[#9BA99E] mb-1">Shift Title</label>
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Welcome Desk"
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BA99E] mb-1">Places</label>
              <input
                type="number"
                min={1}
                value={newCapacity}
                onChange={(e) => setNewCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BA99E] mb-1">Starts</label>
              <input
                type="datetime-local"
                value={newStartAt}
                onChange={(e) => setNewStartAt(e.target.value)}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-xs text-[#F4F7F2]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BA99E] mb-1">Ends</label>
              <input
                type="datetime-local"
                value={newEndAt}
                onChange={(e) => setNewEndAt(e.target.value)}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-xs text-[#F4F7F2]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!newEventId || !newZoneId || !newTitle || !newStartAt || !newEndAt || createShift.isPending}
              onClick={() => createShift.mutate()}
            >
              Add Shift
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
