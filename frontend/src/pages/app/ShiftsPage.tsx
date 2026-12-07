import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { EventItem, PaginatedResponse, ShiftItem, SignupItem, ZoneItem } from "@/types/domain";

export function ShiftsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canCreate = user?.role === "ADMINISTRATOR" || user?.role === "ORGANIZER";
  const isVolunteer = user?.role === "VOLUNTEER";

  const [search, setSearch] = useState("");
  const [monthOffset, setMonthOffset] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [eventId, setEventId] = useState("");
  const [zoneId, setZoneId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [capacity, setCapacity] = useState(5);

  const { data: shiftsData, isLoading } = useQuery({
    queryKey: ["app-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const { data: eventsData } = useQuery({
    queryKey: ["app-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
    enabled: canCreate,
  });

  const { data: zonesData } = useQuery({
    queryKey: ["app-zones-list"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
    enabled: canCreate,
  });

  const { data: signupsData } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
    enabled: isVolunteer,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post("/shifts/", {
        title,
        event: eventId || eventsData?.results?.[0]?.id,
        zone: zoneId || zonesData?.results?.[0]?.id,
        start_at: new Date(startAt).toISOString(),
        end_at: new Date(endAt).toISOString(),
        capacity: Number(capacity),
        status: "PUBLISHED",
      }),
    onSuccess: () => {
      toast.success("Shift created and published.");
      setCreateOpen(false);
      setTitle("");
      qc.invalidateQueries({ queryKey: ["app-shifts"] });
      qc.invalidateQueries({ queryKey: ["app-command-center"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to create shift.")),
  });

  const signupMutation = useMutation({
    mutationFn: async (shiftId: string) => api.post("/signups/", { shift: shiftId }),
    onSuccess: () => {
      toast.success("Signed up for shift!");
      qc.invalidateQueries({ queryKey: ["app-signups"] });
      qc.invalidateQueries({ queryKey: ["app-shifts"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to sign up for shift.")),
  });

  const shifts = shiftsData?.results ?? [];
  const mySignedShiftIds = useMemo(
    () =>
      new Set(
        (signupsData?.results ?? [])
          .filter((s) => s.status === "CONFIRMED")
          .map((s) => s.shift)
      ),
    [signupsData]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return shifts;
    return shifts.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.shift_code.toLowerCase().includes(q) ||
        s.event_title.toLowerCase().includes(q) ||
        s.zone_name.toLowerCase().includes(q)
    );
  }, [shifts, search]);

  const openShifts = shifts.filter((s) => s.confirmed_count < s.capacity).length;
  const fullShifts = shifts.filter((s) => s.confirmed_count >= s.capacity).length;
  const availableSlots = shifts.reduce(
    (a, s) => a + Math.max(0, s.capacity - s.confirmed_count),
    0
  );

  // Calendar calculation
  const baseDate = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth() + monthOffset, 1);
  }, [monthOffset]);
  const monthLabel = baseDate.toLocaleString("en-US", { month: "long", year: "numeric" });
  const shiftDayNumbers = useMemo(() => {
    const set = new Set<number>();
    shifts.forEach((s) => {
      const sd = new Date(s.start_at);
      if (sd.getMonth() === baseDate.getMonth() && sd.getFullYear() === baseDate.getFullYear()) {
        set.add(sd.getDate());
      }
    });
    return set;
  }, [shifts, baseDate]);

  if (isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">
            {canCreate ? "PLATFORM GOVERNANCE" : "VOLUNTEER OPERATIONS"}
          </div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            Live Shift Planner
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Manage schedules, capacity and volunteer availability.
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            ＋ Create Shift
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Shifts</span>
            <span className="vc-kpi-icon">◷</span>
          </div>
          <div className="vc-kpi-value">{shiftsData?.count ?? shifts.length}</div>
          <div className="vc-kpi-note">Across upcoming events</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Open Shifts</span>
            <span className="vc-kpi-icon">◉</span>
          </div>
          <div className="vc-kpi-value">{openShifts}</div>
          <div className="vc-kpi-note">Accepting signups</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Fully Booked</span>
            <span className="vc-kpi-icon">▣</span>
          </div>
          <div className="vc-kpi-value">{fullShifts}</div>
          <div className="vc-kpi-note">Capacity reached</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Available Slots</span>
            <span className="vc-kpi-icon">＋</span>
          </div>
          <div className="vc-kpi-value">{availableSlots}</div>
          <div className="vc-kpi-note">Remaining vacancies</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[0.9fr_1.25fr] gap-4 mb-4">
        {/* Calendar Card */}
        <div className="vc-card !p-4">
          <div className="flex justify-between items-center mb-3.5">
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">{monthLabel}</h3>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={() => setMonthOffset((m) => m - 1)}>
                ‹
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setMonthOffset((m) => m + 1)}>
                ›
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
              <div key={i} className="text-center text-[#7f9482] text-[10px] py-1">
                {d}
              </div>
            ))}
            {Array.from({ length: 35 }, (_, i) => {
              const firstWeekday = (baseDate.getDay() + 6) % 7;
              const daysInMonth = new Date(
                baseDate.getFullYear(),
                baseDate.getMonth() + 1,
                0
              ).getDate();
              const dayNum = i - firstWeekday + 1;
              const inMonth = dayNum >= 1 && dayNum <= daysInMonth;
              const today = new Date();
              const isToday =
                inMonth &&
                dayNum === today.getDate() &&
                baseDate.getMonth() === today.getMonth() &&
                baseDate.getFullYear() === today.getFullYear();
              const hasDot = inMonth && shiftDayNumbers.has(dayNum);
              return (
                <div
                  key={i}
                  className={`min-h-[46px] rounded-[9px] p-1.5 text-[10px] border ${
                    inMonth
                      ? isToday
                        ? "bg-[#0c211a] border-[#70d6c0] text-[#70d6c0]"
                        : "bg-[#0c211a] border-[rgba(139,205,183,0.09)] text-[#b8c7b7]"
                      : "bg-[#0c211a] border-[rgba(139,205,183,0.05)] text-[#b8c7b7] opacity-35"
                  }`}
                >
                  {inMonth ? dayNum : ""}
                  {hasDot && <div className="w-1.5 h-1.5 rounded-full bg-[#70d6c0] mt-1.5" />}
                </div>
              );
            })}
          </div>
        </div>

        {/* Shift Occupancy Card */}
        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
            Shift Occupancy
          </h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-4">
            Live capacity across scheduled shifts
          </p>
          <div className="grid gap-3.5">
            {shifts.slice(0, 5).map((s) => {
              const pct = s.capacity > 0 ? Math.min(100, Math.round((s.confirmed_count / s.capacity) * 100)) : 0;
              return (
                <div key={s.id}>
                  <div className="flex justify-between gap-2 text-[10px] mb-1.5">
                    <span className="text-[#d9e4d6] truncate">{s.title}</span>
                    <span className="text-[#70d6c0] font-extrabold shrink-0">
                      {s.confirmed_count}/{s.capacity}
                    </span>
                  </div>
                  <div className="vc-track">
                    <div className="vc-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* All Shifts Table */}
      <div className="vc-card !p-0 overflow-hidden">
        <div className="px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">All Shifts</h3>
            <p className="text-[10px] text-[#91a99f] mt-1 m-0">
              Capacity, timing and assignment status
            </p>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shifts..."
            className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] outline-none max-w-[220px]"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[700px]">
            <thead>
              <tr>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Shift
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Event
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Date &amp; Time
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Zone
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Occupancy
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Status
                </th>
                <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const pct =
                  s.capacity > 0 ? Math.min(100, Math.round((s.confirmed_count / s.capacity) * 100)) : 0;
                const isFull = s.confirmed_count >= s.capacity;
                const alreadySigned = mySignedShiftIds.has(s.id);
                return (
                  <tr key={s.id} className="border-t border-[rgba(139,205,183,0.09)]">
                    <td className="px-4 py-3 text-[11px]">
                      <b className="text-[#e9f2ed]">{s.shift_code}</b>
                      <div className="text-[#91a99f] mt-0.5">{s.title}</div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">{s.event_title}</td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">
                      <div>{new Date(s.start_at).toLocaleDateString()}</div>
                      <div>
                        {new Date(s.start_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}{" "}
                        –{" "}
                        {new Date(s.end_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">{s.zone_name}</td>
                    <td className="px-4 py-3 text-[11px]">
                      <b className="text-[#e9f2ed]">
                        {s.confirmed_count}/{s.capacity}
                      </b>
                      <div className="w-[100px] mt-1.5 vc-track">
                        <div className="vc-fill" style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={isFull ? "warning" : "live"}>{isFull ? "Full" : "Open"}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {isVolunteer ? (
                        <Button
                          size="sm"
                          variant={alreadySigned ? "ghost" : "primary"}
                          disabled={alreadySigned || isFull || signupMutation.isPending}
                          onClick={() => signupMutation.mutate(s.id)}
                        >
                          {alreadySigned ? "Applied" : isFull ? "Full" : "Sign Up"}
                        </Button>
                      ) : (
                        <Badge tone="neutral">{s.status}</Badge>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Shift">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Shift Name</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Morning Check-in Desk"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Event</label>
            <select
              value={eventId || eventsData?.results?.[0]?.id || ""}
              onChange={(e) => setEventId(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            >
              {(eventsData?.results ?? []).map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Zone</label>
            <select
              value={zoneId || zonesData?.results?.[0]?.id || ""}
              onChange={(e) => setZoneId(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            >
              {(zonesData?.results ?? []).map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Start Time</label>
            <input
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">End Time</label>
            <input
              type="datetime-local"
              required
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">
              Maximum Capacity
            </label>
            <input
              type="number"
              min={1}
              required
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save Shift"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
