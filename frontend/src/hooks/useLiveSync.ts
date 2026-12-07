import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export type LiveConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

interface WsEnvelope {
  type: string;
  server_ts?: string;
  payload?: Record<string, unknown>;
}

export function useLiveSync(enabled: boolean) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<LiveConnectionStatus>(enabled ? "connecting" : "disconnected");
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const retryCountRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const shiftVersionRef = useRef<Map<string, number>>(new Map());

  const clearTimers = () => {
    if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
    if (heartbeatTimerRef.current) window.clearInterval(heartbeatTimerRef.current);
  };

  const connect = useCallback(() => {
    if (!enabled) return;
    clearTimers();

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const apiBase = import.meta.env.VITE_API_BASE_URL as string | undefined;
    let derivedWsBase = "";
    if (!import.meta.env.VITE_WS_BASE_URL && apiBase && apiBase.startsWith("http")) {
      try {
        const parsed = new URL(apiBase);
        const wsProto = parsed.protocol === "https:" ? "wss:" : "ws:";
        derivedWsBase = `${wsProto}//${parsed.host}/ws`;
      } catch {
        derivedWsBase = "";
      }
    }
    const wsUrl = import.meta.env.VITE_WS_BASE_URL
      ? `${import.meta.env.VITE_WS_BASE_URL}/live/`
      : derivedWsBase
      ? `${derivedWsBase}/live/`
      : `${protocol}//${window.location.host}/ws/live/`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      setStatus(retryCountRef.current > 0 ? "reconnecting" : "connecting");

      ws.onopen = () => {
        const wasReconnect = retryCountRef.current > 0;
        retryCountRef.current = 0;
        setStatus("connected");
        setLastUpdated(new Date());

        if (wasReconnect) {
          queryClient.invalidateQueries();
        }

        heartbeatTimerRef.current = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ action: "ping" }));
          }
        }, 20_000);
      };

      ws.onmessage = (event) => {
        try {
          const msg: WsEnvelope = JSON.parse(event.data);
          setLastUpdated(new Date());

          if (msg.type === "shift.updated" && msg.payload) {
            const sid = String(msg.payload.shift_id ?? "");
            const ver = Number(msg.payload.version ?? 0);
            const prev = shiftVersionRef.current.get(sid) ?? 0;
            if (ver > 0 && ver <= prev) return; // Ignore stale out-of-order message
            if (ver > 0) shiftVersionRef.current.set(sid, ver);
            queryClient.invalidateQueries({ queryKey: ["volunteer-shifts"] });
            queryClient.invalidateQueries({ queryKey: ["organizer-shifts"] });
            queryClient.invalidateQueries({ queryKey: ["event-shifts"] });
            queryClient.invalidateQueries({ queryKey: ["organizer-analytics"] });
            queryClient.invalidateQueries({ queryKey: ["admin-analytics"] });
          } else if (msg.type === "signup.personal_update") {
            queryClient.invalidateQueries({ queryKey: ["my-signups"] });
          } else if (msg.type === "attendance.updated") {
            queryClient.invalidateQueries({ queryKey: ["zone-attendance"] });
          } else if (msg.type === "announcement.created") {
            queryClient.invalidateQueries({ queryKey: ["announcements"] });
            if (msg.payload?.title) {
              toast.info(`Announcement: ${String(msg.payload.title)}`);
            }
          } else if (msg.type === "notification.created") {
            queryClient.invalidateQueries({ queryKey: ["notifications"] });
            if (msg.payload?.title) {
              toast.info(String(msg.payload.title));
            }
          } else if (msg.type === "audit.created") {
            queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        clearTimers();
        if (!enabled) {
          setStatus("disconnected");
          return;
        }
        if (retryCountRef.current >= 5) {
          setStatus("disconnected");
          return;
        }
        setStatus("reconnecting");
        const delay = Math.min(1000 * 2 ** retryCountRef.current, 15_000);
        retryCountRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      setStatus("disconnected");
    }
  }, [enabled, queryClient]);

  useEffect(() => {
    connect();
    return () => {
      clearTimers();
      wsRef.current?.close();
    };
  }, [connect]);

  const retryNow = useCallback(() => {
    retryCountRef.current = 0;
    wsRef.current?.close();
    connect();
  }, [connect]);

  return { status, lastUpdated, retryNow };
}
