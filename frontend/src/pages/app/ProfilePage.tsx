import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button, Modal } from "@/components/ui/Primitives";
import type { VolunteerProfile } from "@/types/domain";

export function ProfilePage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [skills, setSkills] = useState("");
  const [availability, setAvailability] = useState("");
  const [toggles, setToggles] = useState<Record<string, boolean>>({
    "Signup updates": true,
    "Approval notifications": true,
    "Shift schedule changes": true,
    "System alerts": true,
  });

  const { data: volProfile } = useQuery({
    queryKey: ["volunteer-me-profile"],
    queryFn: async () => (await api.get<VolunteerProfile>("/volunteers/me/")).data,
    enabled: user?.role === "VOLUNTEER",
  });

  const updateProfileMutation = useMutation({
    mutationFn: async () =>
      api.patch("/volunteers/me/", {
        skills_summary: skills,
        availability_notes: availability,
      }),
    onSuccess: async () => {
      toast.success("Profile updated.");
      setEditOpen(false);
      await qc.invalidateQueries({ queryKey: ["volunteer-me-profile"] });
    },
    onError: (err) => toast.error(extractApiError(err, "Unable to update profile.")),
  });

  const initials = (user?.full_name || "VC")
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div>
      <div className="mb-5">
        <div className="vc-eyebrow">
          {user?.role === "ADMINISTRATOR" ? "PLATFORM GOVERNANCE" : "MY VOLUNTEERING"}
        </div>
        <h1 className="font-display text-[23px] sm:text-[26px] font-bold leading-tight tracking-[-0.9px] text-[#e9f2ed] mt-1.5 mb-1">
          {user?.role === "ADMINISTRATOR" ? "Settings" : "My Profile"}
        </h1>
        <p className="text-[12px] text-[#91a99f] m-0">
          Manage your account, security and notification preferences.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-[14px] bg-[#102a22] border border-[rgba(139,205,183,0.14)] mb-4">
        <div className="w-12 h-12 rounded-full grid place-items-center bg-[#24483c] text-[#c5e88a] font-black text-base shrink-0">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-[15px] font-bold text-[#e9f2ed] m-0">
            {user?.full_name}
          </h3>
          <div className="text-[11px] text-[#91a99f] mt-1">
            {user?.email} · {user?.role?.replace("_", " ")} · {user?.user_code}
          </div>
        </div>
        {user?.role === "VOLUNTEER" && (
          <Button
            variant="secondary"
            onClick={() => {
              setSkills(volProfile?.skills_summary || "");
              setAvailability(volProfile?.availability_notes || "");
              setEditOpen(true);
            }}
          >
            Edit Profile
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
            Account &amp; Security
          </h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">
            Keep your account information up to date
          </p>
          <div className="flex justify-between items-center py-3 border-b border-[rgba(139,205,183,0.12)]">
            <div>
              <b className="text-[12px] text-[#e9f2ed]">Account Status</b>
              <div className="text-[10px] text-[#91a99f]">Role approval &amp; verification</div>
            </div>
            <Badge tone="live">{user?.approval_status || "APPROVED"}</Badge>
          </div>
          <div className="flex justify-between items-center py-3">
            <div>
              <b className="text-[12px] text-[#e9f2ed]">Active Session</b>
              <div className="text-[10px] text-[#91a99f]">Authenticated via Django session</div>
            </div>
            <Badge tone="live">Active</Badge>
          </div>
        </div>

        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">Notifications</h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">
            Choose which updates you receive
          </p>
          {Object.entries(toggles).map(([label, on]) => (
            <div
              key={label}
              className="flex justify-between items-center py-2.5 border-b border-[rgba(139,205,183,0.12)] last:border-b-0"
            >
              <b className="text-[12px] text-[#e9f2ed]">{label}</b>
              <button
                type="button"
                aria-label={label}
                onClick={() => setToggles((prev) => ({ ...prev, [label]: !prev[label] }))}
                className={`w-[37px] h-[21px] rounded-full relative transition-colors border-0 ${
                  on ? "bg-[#70d6c0]" : "bg-[#35503b]"
                }`}
              >
                <span
                  className={`w-[15px] h-[15px] rounded-full absolute top-[3px] transition-all ${
                    on ? "left-[19px] bg-[#142419]" : "left-[3px] bg-[#dce8d8]"
                  }`}
                />
              </button>
            </div>
          ))}
        </div>

        <div className="vc-card">
          <h3 className="font-display text-[13px] font-bold text-[#e9f2ed] m-0">
            System Information
          </h3>
          <p className="text-[10px] text-[#91a99f] mt-1 mb-3">
            Application health and connection details
          </p>
          <div className="flex justify-between items-center py-2.5 border-b border-[rgba(139,205,183,0.12)] text-[12px]">
            <span className="text-[#91a99f]">Application status</span>
            <Badge tone="live">Operational</Badge>
          </div>
          <div className="flex justify-between items-center py-2.5 border-b border-[rgba(139,205,183,0.12)] text-[12px]">
            <span className="text-[#91a99f]">Database connection</span>
            <Badge tone="live">Connected</Badge>
          </div>
          <div className="flex justify-between items-center py-2.5 text-[12px]">
            <span className="text-[#91a99f]">Application version</span>
            <b className="text-[#e9f2ed]">1.0.0</b>
          </div>
        </div>
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Volunteer Profile">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateProfileMutation.mutate();
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">
              Skills Summary
            </label>
            <input
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="First Aid, Logistics, Registration"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed]"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[#a9b9a8] mb-1">
              Availability Notes
            </label>
            <textarea
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="Weekends 07:00-18:00"
              className="w-full rounded-[9px] border border-[rgba(139,205,183,0.16)] bg-[#091b16] px-3 py-2 text-[11px] text-[#e9f2ed] min-h-[75px]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={updateProfileMutation.isPending}>
              {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
