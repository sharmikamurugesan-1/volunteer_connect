import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Calendar, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import type { EventItem, PaginatedResponse } from "@/types/domain";
import { Badge, Button } from "@/components/ui/Primitives";
import { SearchFilterBar, LoadingSkeleton } from "@/components/ui/DataWidgets";
import { EmptyState } from "@/components/StatusStates";
import { HoverCard } from "@/components/MotionPrimitives";

function EventCardArt({ index }: { index: number }) {
  if (index % 3 === 0) {
    return (
      <svg viewBox="0 0 320 96" className="h-full w-full opacity-70" aria-hidden="true">
        <rect x="20" y="20" width="68" height="44" rx="8" fill="#183522" stroke="#C9F45A" strokeOpacity="0.45" />
        <rect x="104" y="14" width="96" height="58" rx="8" fill="#183522" stroke="#C9F45A" strokeOpacity="0.7" />
        <rect x="216" y="24" width="84" height="40" rx="8" fill="#09180F" stroke="#C9F45A" strokeOpacity="0.35" />
        <circle cx="152" cy="43" r="10" fill="#C9F45A" fillOpacity="0.25" stroke="#C9F45A" />
      </svg>
    );
  }
  if (index % 3 === 1) {
    return (
      <svg viewBox="0 0 320 96" className="h-full w-full opacity-75" aria-hidden="true">
        <path d="M 16 74 Q 90 18, 165 52 T 304 22" fill="none" stroke="#C9F45A" strokeWidth="2.5" strokeDasharray="5 5" />
        <circle cx="16" cy="74" r="5" fill="#C9F45A" />
        <circle cx="165" cy="52" r="6" fill="#09180F" stroke="#C9F45A" strokeWidth="2.5" />
        <circle cx="304" cy="22" r="5" fill="#C9F45A" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 320 96" className="h-full w-full opacity-70" aria-hidden="true">
      <circle cx="160" cy="48" r="38" fill="none" stroke="rgba(201,244,90,0.22)" strokeWidth="1.5" />
      <circle cx="160" cy="48" r="22" fill="none" stroke="rgba(201,244,90,0.45)" strokeWidth="1.5" strokeDasharray="4 4" />
      <circle cx="160" cy="48" r="7" fill="#C9F45A" />
    </svg>
  );
}

export function EventsListPage() {
  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<"ALL" | "HAS_SHIFTS">("ALL");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["public-events", search, locationFilter, dateFilter, page],
    queryFn: async () =>
      (
        await api.get<PaginatedResponse<EventItem>>("/events/", {
          params: {
            search: search || undefined,
            location: locationFilter || undefined,
            date_from: dateFilter ? `${dateFilter}T00:00:00Z` : undefined,
            page,
          },
        })
      ).data,
  });

  const allEvents = data?.results ?? [];
  const locations = useMemo(() => Array.from(new Set(allEvents.map((e) => e.location_name))), [allEvents]);

  const events = useMemo(() => {
    return allEvents.filter((evt) => {
      if (availabilityFilter === "HAS_SHIFTS" && evt.shift_count === 0) return false;
      return true;
    });
  }, [allEvents, availabilityFilter]);

  const hasFilters = Boolean(search || locationFilter || dateFilter || availabilityFilter !== "ALL");

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="font-mono-code text-xs uppercase tracking-widest text-[#C9F45A]">Event Directory</div>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl font-extrabold uppercase text-[#F2F0D9]">
            Explore Events
          </h1>
          <p className="mt-1.5 text-sm text-[#C1CBB9]">
            Server-side filtered directory of published community events with live shift capacity.
          </p>
        </div>
        <div className="font-mono-code text-xs text-[#A6B49D]">
          {data?.count ?? events.length} published events
        </div>
      </div>

      {/* Filters */}
      <SearchFilterBar
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search events or locations..."
      >
        <select
          aria-label="Filter by Location"
          value={locationFilter}
          onChange={(e) => {
            setLocationFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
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
          aria-label="Filter by Date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        />
        <select
          aria-label="Filter by Availability"
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value as "ALL" | "HAS_SHIFTS")}
          className="rounded-xl border border-[rgba(201,244,90,0.2)] bg-[#09180F] px-3 py-2 text-sm text-[#F2F0D9]"
        >
          <option value="ALL">All Events</option>
          <option value="HAS_SHIFTS">With Open Shifts</option>
        </select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setLocationFilter("");
              setDateFilter("");
              setAvailabilityFilter("ALL");
              setPage(1);
            }}
          >
            Reset
          </Button>
        )}
      </SearchFilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : isError ? (
        <EmptyState title="Unable to load events" description="Please verify the backend API connection and retry." />
      ) : events.length === 0 ? (
        <EmptyState
          title="No matching events found"
          description="Try adjusting your search keywords, location, date, or availability filters."
        />
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {events.map((evt, idx) => (
              <HoverCard key={evt.id}>
                <Link
                  to={`/events/${evt.id}`}
                  className="group flex h-full flex-col rounded-2xl border border-[rgba(201,244,90,0.18)] bg-[#102719] overflow-hidden hover:border-[#C9F45A] transition-colors"
                >
                  <div className="relative h-28 bg-[#09180F] border-b border-[rgba(201,244,90,0.14)] overflow-hidden">
                    <EventCardArt index={idx} />
                    <div className="absolute top-3 left-4 right-4 flex items-center justify-between">
                      <span className="font-mono-code text-[11px] font-semibold text-[#C9F45A] bg-[#102719]/90 px-2.5 py-0.5 rounded-full border border-[rgba(201,244,90,0.25)]">
                        {evt.event_code}
                      </span>
                      <Badge tone="live">{evt.status}</Badge>
                    </div>
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <h2 className="font-display text-2xl font-bold uppercase text-[#F2F0D9] group-hover:text-[#C9F45A] transition-colors">
                        {evt.title}
                      </h2>
                      <p className="mt-2 text-sm text-[#C1CBB9] line-clamp-2">{evt.description}</p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-[rgba(201,244,90,0.12)] space-y-2 text-xs text-[#A6B49D]">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#C9F45A]" /> {evt.location_name}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-[#C9F45A]" /> {new Date(evt.start_at).toLocaleString()}
                      </div>
                      <div className="pt-2 flex items-center justify-between text-[#C9F45A] font-semibold">
                        <span className="font-mono-code text-[11px]">
                          {evt.zone_count} Zones • {evt.shift_count} Shifts
                        </span>
                        <span className="inline-flex items-center gap-1">
                          View Details <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </HoverCard>
            ))}
          </div>

          {(data?.previous || data?.next) && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                variant="outline"
                size="sm"
                disabled={!data?.previous}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </Button>
              <span className="font-mono-code text-xs text-[#A6B49D]">Page {page}</span>
              <Button variant="outline" size="sm" disabled={!data?.next} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
