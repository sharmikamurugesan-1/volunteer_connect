import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { api } from "@/lib/api";
import type { NotificationItem, PaginatedResponse } from "@/types/domain";

export function NotificationPanel({ enabled = true }: { enabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await api.get<PaginatedResponse<NotificationItem>>("/notifications/")).data,
    enabled,
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) => (await api.post(`/notifications/${id}/read/`)).data,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const notifications = data?.results ?? [];
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open notifications"
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[rgba(201,244,90,0.18)] bg-[#183522]/70 text-[#F2F0D9] hover:border-[#C9F45A] hover:text-[#C9F45A] transition-colors"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C9F45A] px-1 font-mono-code text-[10px] font-bold text-[#09180F]">
            {unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-[rgba(201,244,90,0.22)] bg-[#102719] p-4 shadow-2xl z-50"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[rgba(201,244,90,0.14)]">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#F2F0D9]">Notifications</div>
                <div className="text-[11px] text-[#A6B49D]">
                  {unreadCount} unread • Real-time alert feed
                </div>
              </div>
              <CheckCheck className="h-4 w-4 text-[#C9F45A]" />
            </div>

            <div className="mt-3 max-h-80 overflow-y-auto space-y-2 pr-1">
              {notifications.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#A6B49D]">No notifications yet.</div>
              ) : (
                notifications.slice(0, 12).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 text-xs transition-colors ${
                      n.is_read
                        ? "border-[rgba(201,244,90,0.1)] bg-[#09180F]/60 opacity-75"
                        : "border-[#C9F45A]/30 bg-[#183522]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-[#F2F0D9]">{n.title}</span>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markReadMutation.mutate(n.id)}
                          className="shrink-0 font-mono-code text-[10px] text-[#C9F45A] hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-[#C1CBB9] leading-relaxed">{n.message}</p>
                    <div className="mt-1.5 font-mono-code text-[10px] text-[#A6B49D]">
                      {new Date(n.created_at).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
