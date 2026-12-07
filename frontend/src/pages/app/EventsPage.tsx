import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { EventItem, PaginatedResponse, ShiftItem } from "@/types/domain";

export function EventsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canManage = user?.role === "ORGANIZER" || user?.role === "ADMINISTRATOR";

  const [viewMode, setViewMode] = useState<"card" | "list" | "calendar">("card");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");

  const { data: eventsData, isLoading } = useQuery({
    queryKey: ["app-events-list", search],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<EventItem>>("/events/", {
          params: { search: search || undefined },
        })
      ).data,
  });

  const { data: shiftsData } = useQuery({
    queryKey: ["app-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      (
        await api.post("/events/", {
          title,
          location_name: locationName,
          description,
          start_at: new Date(startAt).toISOString(),
          end_at: new Date(endAt).toISOString(),
          status: "PUBLISHED",
        })
      ).data,
    onSuccess: () => {
      toast.success("Event created and published.");
      setCreateOpen(false);
      setTitle("");
      setLocationName("");
      setDescription("");
      setStartAt("");
      setEndAt("");
      qc.invalidateQueries({ queryKey: ["app-events-list"] });
      qc.invalidateQueries({ queryKey: ["app-events"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to create event.")),
  });

  const events = eventsData?.results ?? [];
  const shifts = shiftsData?.results ?? [];

  const stats = useMemo(() => {
    const published = events.filter((e) => e.status === "PUBLISHED").length;
    const totalFilled = shifts.reduce((a, s) => a + s.confirmed_count, 0);
    const totalCap = shifts.reduce((a, s) => a + s.capacity, 0);
    return { published, totalFilled, totalCap };
  }, [events, shifts]);

  if (isLoading) return <LoadingSkeleton rows={6} />;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">{canManage ? "PLATFORM GOVERNANCE" : "MY VOLUNTEERING"}</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            {canManage ? "Event Management" : "Find Events"}
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Create, publish and coordinate community events.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events..."
            className="rounded-[10px] border border-[rgba(139,205,183,0.16)] bg-[#0b211a] px-3 py-2 text-[11px] text-[#e9f2ed] outline-none w-44"
          />
          {canManage && (
            <Button variant="primary" onClick={() => setCreateOpen(true)}>
              ＋ Create Event
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Events</span>
            <span className="vc-kpi-icon">▦</span>
          </div>
          <div className="vc-kpi-value">{eventsData?.count ?? events.length}</div>
          <div className="vc-kpi-note">All event records</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Published</span>
            <span className="vc-kpi-icon">◉</span>
          </div>
          <div className="vc-kpi-value">{stats.published}</div>
          <div className="vc-kpi-note">Visible to volunteers</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Upcoming</span>
            <span className="vc-kpi-icon">◷</span>
          </div>
          <div className="vc-kpi-value">
            {events.filter((e) => new Date(e.start_at) >= new Date()).length}
          </div>
          <div className="vc-kpi-note">Scheduled events</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Volunteer Capacity</span>
            <span className="vc-kpi-icon">♙</span>
          </div>
          <div className="vc-kpi-value">
            {stats.totalFilled}/{stats.totalCap}
          </div>
          <div className="vc-kpi-note">Filled across events</div>
        </div>
      </div>

      <div className="flex gap-1.5 mb-4">
        {(
          [
            ["card", "Card View"],
            ["list", "List View"],
            ["calendar", "Calendar View"],
          ] as const
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setViewMode(mode)}
            className={`px-3 py-1.5 rounded-[9px] text-[10px] border transition-colors ${
              viewMode === mode
                ? "bg-[#c5e88a] border-[#c5e88a] text-[#17291f] font-extrabold"
                : "bg-[#102920] border-[rgba(139,205,183,0.13)] text-[#9fb09f]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {viewMode === "card" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {events.map((e) => {
            const evShifts = shifts.filter((s) => s.event === e.id);
            const filled = evShifts.reduce((a, s) => a + s.confirmed_count, 0);
            const cap = evShifts.reduce((a, s) => a + s.capacity, 0);
            const pct = cap > 0 ? Math.round((filled / cap) * 100) : 0;
            return (
              <div key={e.id} className="vc-card !p-0 overflow-hidden">
                <div className="vc-event-cover">
                  <span className="text-[10px] tracking-[1.5px] uppercase text-[#d5e7c9] relative">
                    Community · Volunteer Initiative
                  </span>
                </div>
                <div className="p-4">
                  <div className="flex justify-between items-center gap-2 mb-2">
                    <Badge tone={e.status === "PUBLISHED" ? "live" : "warning"}>{e.status}</Badge>
                    <span className="text-[10px] text-[#91a99f]">
                      {e.shift_count ?? evShifts.length} shifts
                    </span>
                  </div>
                  <h3 className="font-display text-[14px] font-bold text-[#e9f2ed] mb-2.5">
                    {e.title}
                  </h3>
                  <div className="text-[10px] text-[#91a99f] space-y-1.5">
                    <div>▦ &nbsp; {new Date(e.start_at).toLocaleDateString()}</div>
                    <div>⌖ &nbsp; {e.location_name}</div>
                    <div>♙ &nbsp; Organizer: {e.organizer_name}</div>
                  </div>
                  <div className="flex justify-between items-center mt-3.5 pt-3 border-t border-[rgba(139,205,183,0.14)] text-[11px]">
                    <span className="text-[#91a99f]">
                      {filled}/{cap} volunteers
                    </span>
                    <b className="text-[#c5e88a]">{pct}%</b>
                  </div>
                  <div className="vc-track mt-1.5">
                    <div className="vc-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    <Button variant="secondary" size="sm" onClick={() => setSelectedEvent(e)}>
                      View Details →
                    </Button>
                    <Link to="/shifts">
                      <Button variant="ghost" size="sm">
                        Shifts
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === "list" && (
        <div className="vc-card !p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse min-w-[650px]">
              <thead>
                <tr>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Event
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Date
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Location
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Organizer
                  </th>
                  <th className="text-left text-[9px] uppercase tracking-wider text-[#88a69a] font-extrabold bg-[rgba(4,15,9,0.28)] px-4 py-3">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id} className="border-t border-[rgba(139,205,183,0.09)]">
                    <td className="px-4 py-3 text-[11px] font-bold text-[#e9f2ed]">{e.title}</td>
                    <td className="px-4 py-3 text-[11px] text-[#d9e4d6]">
                      {new Date(e.start_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">{e.location_name}</td>
                    <td className="px-4 py-3 text-[11px] text-[#91a99f]">{e.organizer_name}</td>
                    <td className="px-4 py-3">
                      <Badge tone={e.status === "PUBLISHED" ? "live" : "warning"}>{e.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {viewMode === "calendar" && (
        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] mb-3">
            Scheduled Event Timeline
          </h3>
          <div className="space-y-2.5">
            {events.map((e) => (
              <div
                key={e.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-[#0c211a] border border-[rgba(139,205,183,0.12)] px-4 py-3"
              >
                <div>
                  <div className="text-[12px] font-bold text-[#e9f2ed]">{e.title}</div>
                  <div className="text-[10px] text-[#91a99f] mt-0.5">
                    {new Date(e.start_at).toLocaleString()} · {e.location_name}
                  </div>
                </div>
                <Badge tone="live">{e.status}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Event">
        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            createMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Event Name</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Community Cleanup"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">
              Location / Zone
            </label>
            <input
              required
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="Civic Grounds Hall A"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Start</label>
            <input
              type="datetime-local"
              required
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">End</label>
            <input
              type="datetime-local"
              required
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Description</label>
            <textarea
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the event"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed] min-h-[80px]"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 mt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save Event"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || "Event Details"}
      >
        {selectedEvent && (
          <div className="space-y-3 text-[12px] text-[#d9e4d6]">
            <div className="flex items-center gap-2">
              <Badge tone="live">{selectedEvent.status}</Badge>
              <span className="text-[#91a99f]">{selectedEvent.event_code}</span>
            </div>
            <p className="text-[#91a99f]">{selectedEvent.description}</p>
            <div className="space-y-1 text-[11px]">
              <div>
                <b>Location:</b> {selectedEvent.location_name}
              </div>
              <div>
                <b>Organizer:</b> {selectedEvent.organizer_name}
              </div>
              <div>
                <b>Schedule:</b> {new Date(selectedEvent.start_at).toLocaleString()} –{" "}
                {new Date(selectedEvent.end_at).toLocaleString()}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setSelectedEvent(null)}>
                Close
              </Button>
              <Link to="/shifts">
                <Button variant="primary">View Shifts →</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
