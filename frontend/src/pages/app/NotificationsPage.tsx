import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, Megaphone } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { AnnouncementItem, EventItem, NotificationItem, PaginatedResponse } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

export function NotificationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const canBroadcast = user?.role !== "VOLUNTEER";

  const [eventId, setEventId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<"INFO" | "WARNING" | "URGENT">("INFO");

  const { data: notifData, isLoading: notifLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get<PaginatedResponse<NotificationItem>>("/notifications/")).data,
  });

  const { data: annData, isLoading: annLoading } = useQuery({
    queryKey: ["app-announcements"],
    queryFn: async () => (await api.get<PaginatedResponse<AnnouncementItem>>("/announcements/")).data,
  });

  const { data: eventsData } = useQuery({
    queryKey: ["app-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
    enabled: canBroadcast,
  });

  const markRead = useMutation({
    mutationFn: async (id: string) => (await api.post(`/notifications/${id}/read/`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const sendAnnouncement = useMutation({
    mutationFn: async () =>
      (await api.post("/announcements/", { event: eventId, title, body, priority })).data,
    onSuccess: () => {
      toast.success("Announcement sent.");
      setTitle("");
      setBody("");
      queryClient.invalidateQueries({ queryKey: ["app-announcements"] });
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  const notifications = notifData?.results ?? [];
  const unread = useMemo(() => notifications.filter((n) => !n.is_read), [notifications]);
  const read = useMemo(() => notifications.filter((n) => n.is_read), [notifications]);
  const announcements = annData?.results ?? [];

  if (notifLoading || annLoading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F7F2]">Notifications</h1>
        <p className="mt-1 text-sm text-[#9BA99E]">
          Stay up to date with shift confirmations, schedule updates, and team announcements.
        </p>
      </div>

      {canBroadcast && (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F4F7F2]">
            <Megaphone className="h-4 w-4 text-[#BEF264]" />
            <span>Send Announcement</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              value={eventId}
              onChange={(e) => setEventId(e.target.value)}
              className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            >
              <option value="">Select event</option>
              {(eventsData?.results ?? []).map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement title"
              className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            />
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as "INFO" | "WARNING" | "URGENT")}
              className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
            >
              <option value="INFO">General Update</option>
              <option value="WARNING">Important</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a clear message for event participants..."
            rows={2}
            className="w-full rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3 py-2 text-sm text-[#F4F7F2]"
          />
          <Button
            size="sm"
            disabled={!eventId || !title || !body || sendAnnouncement.isPending}
            onClick={() => sendAnnouncement.mutate()}
          >
            Send Announcement
          </Button>
        </div>
      )}

      {/* Unread Notifications */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[#F4F7F2] flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#BEF264]" />
            Unread ({unread.length})
          </h2>
        </div>
        {unread.length === 0 ? (
          <div className="text-xs text-[#9BA99E] py-2">You have read all your notifications.</div>
        ) : (
          <div className="space-y-2.5">
            {unread.map((n) => (
              <div
                key={n.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[rgba(190,242,100,0.25)] bg-[#14261c] p-4"
              >
                <div>
                  <div className="text-sm font-semibold text-[#F4F7F2]">{n.title}</div>
                  <p className="mt-0.5 text-xs text-[#9BA99E]">{n.message}</p>
                  <div className="mt-1.5 text-[11px] text-[#9BA99E]">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => markRead.mutate(n.id)}>
                  Mark as read
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Announcements */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-3">
        <h2 className="text-base font-bold text-[#F4F7F2]">Event Announcements</h2>
        {announcements.length === 0 ? (
          <EmptyState title="No announcements yet" description="Event updates from organizers will appear here." />
        ) : (
          <div className="space-y-2.5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F4F7F2]">{a.title}</span>
                  <Badge tone={a.priority === "URGENT" ? "danger" : a.priority === "WARNING" ? "warning" : "info"}>
                    {a.priority === "URGENT" ? "Urgent" : a.priority === "WARNING" ? "Important" : "Update"}
                  </Badge>
                </div>
                <p className="text-xs text-[#9BA99E]">{a.body}</p>
                <div className="text-[11px] text-[#9BA99E]">
                  {a.event_title} • {a.author_name} • {new Date(a.created_at).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Earlier Read Notifications */}
      {read.length > 0 && (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-5 space-y-3">
          <h2 className="text-base font-bold text-[#F4F7F2]">Earlier</h2>
          <div className="space-y-2">
            {read.slice(0, 8).map((n) => (
              <div key={n.id} className="rounded-xl bg-[#070E0A] p-3.5 border border-[rgba(244,247,242,0.06)] opacity-80">
                <div className="text-xs font-semibold text-[#F4F7F2]">{n.title}</div>
                <div className="text-xs text-[#9BA99E] mt-0.5">{n.message}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
