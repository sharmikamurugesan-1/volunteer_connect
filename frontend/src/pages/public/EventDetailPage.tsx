import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Calendar, MapPin } from "lucide-react";
import { api } from "@/lib/api";
import type { EventItem } from "@/types/domain";
import { LiveShiftPlanner } from "@/components/LiveShiftPlanner";
import { Badge } from "@/components/ui/Primitives";
import { EmptyState, LoadingState } from "@/components/StatusStates";

export function EventDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: event, isLoading } = useQuery({
    queryKey: ["event-detail", id],
    queryFn: async () => (await api.get<EventItem>(`/events/${id}/`)).data,
    enabled: !!id,
  });

  if (isLoading) return <LoadingState label="Loading event details..." />;

  if (!event) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState title="Event not found" description="This event may be unpublished or removed." />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <div>
        <Link to="/events" className="text-sm font-semibold text-[#C9F45A] hover:underline">
          ← Back to Explore Events
        </Link>

        <div className="mt-4 rounded-2xl border border-[rgba(201,244,90,0.2)] bg-[#102719] p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-code text-xs text-[#C9F45A]">{event.event_code}</span>
            <Badge tone="live">{event.status}</Badge>
          </div>
          <h1 className="mt-3 font-display text-4xl font-extrabold uppercase text-[#F2F0D9]">{event.title}</h1>
          <p className="mt-3 text-[#C1CBB9]">{event.description}</p>
          <div className="mt-5 flex flex-wrap gap-6 text-sm text-[#C1CBB9]">
            <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4 text-[#C9F45A]" /> {event.location_name}</span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4 text-[#C9F45A]" /> {new Date(event.start_at).toLocaleString()} — {new Date(event.end_at).toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      <div>
        <h2 className="mb-4 font-display text-2xl font-extrabold uppercase text-[#F2F0D9]">Event Shift Schedule</h2>
        <LiveShiftPlanner mode="public-preview" fixedEventId={id} />
      </div>
    </div>
  );
}
