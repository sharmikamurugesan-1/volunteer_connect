import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import { LoadingSkeleton } from "@/components/ui/DataWidgets";
import type { EventItem, PaginatedResponse, User, ZoneItem } from "@/types/domain";

export function ZonesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const canCreate = user?.role === "ADMINISTRATOR" || user?.role === "ORGANIZER";

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [eventId, setEventId] = useState("");
  const [zoneLeadId, setZoneLeadId] = useState("");
  const [description, setDescription] = useState("");

  const { data: zonesData, isLoading } = useQuery({
    queryKey: ["app-zones-list"],
    queryFn: async () => (await api.get<PaginatedResponse<ZoneItem>>("/zones/")).data,
  });

  const { data: mapData } = useQuery({
    queryKey: ["app-zones-map"],
    queryFn: async () =>
      (
        await api.get<{
          zones: Array<{ id: string; confirmed_count: number; capacity: number }>;
        }>("/zones/map/")
      ).data,
  });

  const { data: eventsData } = useQuery({
    queryKey: ["app-events"],
    queryFn: async () => (await api.get<PaginatedResponse<EventItem>>("/events/")).data,
    enabled: canCreate,
  });

  const { data: usersData } = useQuery({
    queryKey: ["admin-users-leads"],
    queryFn: async () => (await api.get<PaginatedResponse<User>>("/auth/users/")).data,
    enabled: user?.role === "ADMINISTRATOR",
  });

  const createMutation = useMutation({
    mutationFn: async () =>
      api.post("/zones/", {
        name,
        event: eventId || eventsData?.results?.[0]?.id,
        zone_lead: zoneLeadId || null,
        description,
      }),
    onSuccess: () => {
      toast.success("Zone created.");
      setCreateOpen(false);
      setName("");
      setDescription("");
      qc.invalidateQueries({ queryKey: ["app-zones-list"] });
      qc.invalidateQueries({ queryKey: ["app-zones-map"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to create zone.")),
  });

  const zones = zonesData?.results ?? [];
  const mapRows = mapData?.zones ?? [];
  const totalVols = useMemo(
    () => mapRows.reduce((a, z) => a + (z.confirmed_count || 0), 0),
    [mapRows]
  );

  if (isLoading) return <LoadingSkeleton rows={5} />;

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="vc-eyebrow">PLATFORM GOVERNANCE</div>
          <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
            Zone Management
          </h1>
          <p className="text-[12px] text-[#91a99f] m-0">
            Organize volunteers and operations by assigned zone.
          </p>
        </div>
        {canCreate && (
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            ＋ Create Zone
          </Button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 mb-4">
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Total Zones</span>
            <span className="vc-kpi-icon">⌖</span>
          </div>
          <div className="vc-kpi-value">{zonesData?.count ?? zones.length}</div>
          <div className="vc-kpi-note">Configured zones</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Active Zones</span>
            <span className="vc-kpi-icon">◉</span>
          </div>
          <div className="vc-kpi-value">{zonesData?.count ?? zones.length}</div>
          <div className="vc-kpi-note">Currently operating</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Zone Leads</span>
            <span className="vc-kpi-icon">♙</span>
          </div>
          <div className="vc-kpi-value">{zones.filter((z) => !!z.zone_lead).length}</div>
          <div className="vc-kpi-note">Assigned leads</div>
        </div>
        <div className="vc-card vc-kpi">
          <div className="vc-kpi-top">
            <span>Volunteers</span>
            <span className="vc-kpi-icon">♡</span>
          </div>
          <div className="vc-kpi-value">{totalVols}</div>
          <div className="vc-kpi-note">Across all zones</div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {zones.map((z) => {
          const stat = mapRows.find((m) => m.id === z.id);
          return (
            <div key={z.id} className="vc-card !p-4">
              <div className="text-[19px] text-[#70d6c0] mb-2.5">⌖</div>
              <Badge tone="live">Active</Badge>
              <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] mt-3 mb-1">
                {z.name}
              </h3>
              <div className="font-display text-[23px] font-extrabold text-[#c5e88a] my-2">
                {stat?.confirmed_count ?? 0}
              </div>
              <div className="text-[11px] text-[#91a99f]">Assigned volunteers</div>
              <div className="text-[10px] text-[#91a99f] mt-2">
                Zone Lead: {z.zone_lead_name || "Unassigned"}
              </div>
              <div className="flex justify-between items-center mt-3.5 pt-3 border-t border-[rgba(139,205,183,0.14)] text-[10px]">
                <span className="text-[#91a99f] truncate max-w-[130px]">{z.event_title}</span>
                <span className="text-[#c5e88a] font-bold">{z.zone_code}</span>
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Zone">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Zone Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="North Zone"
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
          {usersData && (
            <div>
              <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Zone Lead</label>
              <select
                value={zoneLeadId}
                onChange={(e) => setZoneLeadId(e.target.value)}
                className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
              >
                <option value="">Unassigned</option>
                {usersData.results
                  .filter((u) => u.role === "ZONE_LEAD" || u.role === "ADMINISTRATOR")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name}
                    </option>
                  ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed] min-h-[70px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save Zone"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
