import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Calendar, MapPin, Plus, Users } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton, SearchFilterBar } from "@/components/ui/DataWidgets";
import type { EventItem, PaginatedResponse, ShiftItem } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

function EventPhotoBanner({ index }: { index: number }) {
  const palettes = [
    { bg: "#112218", hill1: "#193323", hill2: "#21442f", sun: "#BEF264" },
    { bg: "#0f1e16", hill1: "#162d20", hill2: "#1f3d2c", sun: "#34D399" },
    { bg: "#122319", hill1: "#1b3626", hill2: "#254934", sun: "#BEF264" },
  ];
  const p = palettes[index % palettes.length];
  return (
    <svg viewBox="0 0 480 180" className="h-full w-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="480" height="180" fill={p.bg} />
      <circle cx="385" cy="48" r="28" fill={p.sun} fillOpacity="0.16" />
      <circle cx="385" cy="48" r="12" fill={p.sun} fillOpacity="0.3" />
      <path d="M0 130 Q110 75 230 112 T480 95 L480 180 L0 180 Z" fill={p.hill1} />
      <path d="M0 152 Q160 110 310 140 T480 128 L480 180 L0 180 Z" fill={p.hill2} />
    </svg>
  );
}

export function EventsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canManage = user?.role === "ORGANIZER" || user?.role === "ADMINISTRATOR";

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "OPEN">("ALL");

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [locationName, setLocationName] = useState("");
  const [description, setDescription] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const { data: eventsData, isLoading } = useQuery({
    queryKey: ["app-events-list", search, locationFilter, dateFilter],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<EventItem>>("/events/", {
          params: {
            search: search || undefined,
            location: locationFilter || undefined,
            date_from: dateFilter ? `${dateFilter}T00:00:00Z` : undefined,
          },
        })
      ).data,
  });

  const { data: shiftsData } = useQuery({
    queryKey: ["app-shifts"],
    queryFn: async () => (await api.get<PaginatedResponse<ShiftItem>>("/shifts/")).data,
  });

  const createEvent = useMutation({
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
      queryClient.invalidateQueries({ queryKey: ["app-events-list"] });
      queryClient.invalidateQueries({ queryKey: ["app-events"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const togglePublish = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      (await api.patch(`/events/${id}/`, { status })).data,
    onSuccess: () => {
      toast.success("Event status updated.");
      setSelectedEvent(null);
      queryClient.invalidateQueries({ queryKey: ["app-events-list"] });
      queryClient.invalidateQueries({ queryKey: ["app-events"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const allEvents = eventsData?.results ?? [];
  const shifts = shiftsData?.results ?? [];

  const openPlacesByEvent = useMemo(() => {
    const map = new Map<string, number>();
    for (const sh of shifts) {
      map.set(sh.event, (map.get(sh.event) ?? 0) + Math.max(0, sh.vacancies));
    }
    return map;
  }, [shifts]);

  const locations = useMemo(() => Array.from(new Set(allEvents.map((e) => e.location_name))), [allEvents]);

  const events = useMemo(() => {
    return allEvents.filter((ev) => {
      if (availabilityFilter === "OPEN" && (openPlacesByEvent.get(ev.id) ?? 0) === 0) return false;
      return true;
    });
  }, [allEvents, availabilityFilter, openPlacesByEvent]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">Explore Events</h1>
          <p className="mt-1 text-sm text-[#9BA99E]">
            Discover upcoming community events and check available volunteer places.
          </p>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Create Event
          </Button>
        )}
      </div>

      <SearchFilterBar search={search} onSearchChange={setSearch} searchPlaceholder="Search events or locations...">
        <select
          aria-label="Filter by location"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
        >
          <option value="">All Locations</option>
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>
        <input
          type="date"
          aria-label="Filter by date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
        />
        <select
          aria-label="Filter by available places"
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value as "ALL" | "OPEN")}
          className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
        >
          <option value="ALL">All Events</option>
          <option value="OPEN">Available Places Only</option>
        </select>
      </SearchFilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : events.length === 0 ? (
        <EmptyState title="No events match your filters" description="Try clearing the search or location filter." />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((evt, idx) => {
            const openPlaces = openPlacesByEvent.get(evt.id) ?? 0;
            return (
              <div
                key={evt.id}
                className="group rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] overflow-hidden flex flex-col justify-between transition-colors hover:border-[rgba(190,242,100,0.3)]"
              >
                <div>
                  <div className="relative h-40 overflow-hidden border-b border-[rgba(244,247,242,0.08)]">
                    <EventPhotoBanner index={idx} />
                    <div className="absolute top-3 right-3 z-10">
                      <Badge tone={evt.status === "PUBLISHED" ? "live" : "neutral"}>
                        {evt.status === "PUBLISHED" ? "Open" : "Draft"}
                      </Badge>
                    </div>
                  </div>
                  <div className="p-5 space-y-2.5">
                    <h2 className="text-lg font-bold text-[#F4F7F2] group-hover:text-[#BEF264] transition-colors">
                      {evt.title}
                    </h2>
                    <p className="text-xs text-[#9BA99E] line-clamp-2">
                      {evt.description || "Community volunteer coordination event."}
                    </p>
                    <div className="pt-2 space-y-1.5 text-xs text-[#9BA99E]">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#BEF264]" />
                        {new Date(evt.start_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#BEF264]" />
                        {evt.location_name}
                      </div>
                      <div className="flex items-center gap-1.5 text-[#34D399] font-medium">
                        <Users className="h-3.5 w-3.5" />
                        {openPlaces} available places
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-3 border-t border-[rgba(244,247,242,0.06)] flex items-center justify-between gap-2">
                  <Button variant="outline" size="sm" onClick={() => setSelectedEvent(evt)}>
                    Event Details
                  </Button>
                  <Link to="/app/shifts">
                    <Button size="sm">Book a Shift</Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Event Details Modal */}
      <Modal
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? "Event Details"}
      >
        {selectedEvent && (
          <div className="space-y-4 text-sm">
            <p className="text-[#9BA99E]">{selectedEvent.description || "No additional description provided."}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#070E0A] p-4 border border-[rgba(244,247,242,0.08)] text-xs">
              <div>
                <span className="text-[#9BA99E]">Location</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">{selectedEvent.location_name}</div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Available Places</span>
                <div className="mt-0.5 font-semibold text-[#34D399]">
                  {openPlacesByEvent.get(selectedEvent.id) ?? 0} places
                </div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Starts</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">
                  {new Date(selectedEvent.start_at).toLocaleString()}
                </div>
              </div>
              <div>
                <span className="text-[#9BA99E]">Ends</span>
                <div className="mt-0.5 font-semibold text-[#F4F7F2]">
                  {new Date(selectedEvent.end_at).toLocaleString()}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              {canManage && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={togglePublish.isPending}
                  onClick={() =>
                    togglePublish.mutate({
                      id: selectedEvent.id,
                      status: selectedEvent.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                    })
                  }
                >
                  {selectedEvent.status === "PUBLISHED" ? "Move to Draft" : "Publish Event"}
                </Button>
              )}
              <Link to="/app/shifts">
                <Button size="sm">View Schedule</Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>

      {/* Create Event Modal (Organizers / Admins only) */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Event">
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#9BA99E] mb-1">Event Name</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Neighborhood Park Cleanup"
              className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9BA99E] mb-1">Location</label>
            <input
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="e.g. Riverside Park"
              className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#9BA99E] mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Short summary for volunteers..."
              className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#9BA99E] mb-1">Start Time</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full rounded-xl border border-[rgba(244,247,242,0.1)] bg-[#070E0A] px-3 py-2 text-xs text-[#F4F7F2]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#9BA99E] mb-1">End Time</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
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
              disabled={!title || !locationName || !startAt || !endAt || createEvent.isPending}
              onClick={() => createEvent.mutate()}
            >
              {createEvent.isPending ? "Creating..." : "Publish Event"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
