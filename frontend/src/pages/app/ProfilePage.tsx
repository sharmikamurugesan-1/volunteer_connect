import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Award, Calendar, Clock } from "lucide-react";
import { api, extractApiError } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Badge, Button } from "@/components/ui/Primitives";
import { LoadingSkeleton, MetricWidget } from "@/components/ui/DataWidgets";
import type { PaginatedResponse, SignupItem, VolunteerProfile } from "@/types/domain";
import { EmptyState } from "@/components/StatusStates";

interface EngagementData {
  verified_hours: number;
  completed_shifts: number;
  certificate: { eligible: boolean; certificate_code: string | null };
}

const ROLE_LABELS: Record<string, string> = {
  VOLUNTEER: "Volunteer",
  ORGANIZER: "Organizer",
  ZONE_LEAD: "Zone Lead",
  ADMINISTRATOR: "Administrator",
};

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const isVolunteer = user?.role === "VOLUNTEER";

  const { data: profile, isLoading } = useQuery({
    queryKey: ["volunteer-me"],
    queryFn: async () => (await api.get<VolunteerProfile>("/volunteers/me/")).data,
    enabled: isVolunteer,
  });

  const { data: engagement } = useQuery({
    queryKey: ["volunteer-engagement"],
    queryFn: async () => (await api.get<EngagementData>("/volunteers/me/engagement/")).data,
    enabled: isVolunteer,
  });

  const { data: signupsData } = useQuery({
    queryKey: ["app-signups"],
    queryFn: async () => (await api.get<PaginatedResponse<SignupItem>>("/signups/")).data,
  });

  const [skills, setSkills] = useState("");
  const [availability, setAvailability] = useState("");
  const [initialized, setInitialized] = useState(false);

  if (profile && !initialized) {
    setSkills(profile.skills_summary);
    setAvailability(profile.availability_notes);
    setInitialized(true);
  }

  const updateProfile = useMutation({
    mutationFn: async () =>
      (await api.patch("/volunteers/me/", { skills_summary: skills, availability_notes: availability })).data,
    onSuccess: () => {
      toast.success("Profile saved.");
      refreshUser();
    },
    onError: (err) => toast.error(extractApiError(err)),
  });

  if (isVolunteer && isLoading) return <LoadingSkeleton rows={3} />;

  const initials = (user?.full_name || "VC")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const signups = signupsData?.results ?? [];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Profile Header */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#14261c] border border-[rgba(190,242,100,0.3)] text-xl font-bold text-[#BEF264]">
            {initials}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#F4F7F2]">{user?.full_name}</h1>
            <div className="text-sm text-[#9BA99E]">{user?.email}</div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge tone="info">{user?.role ? ROLE_LABELS[user.role] ?? "Member" : "Member"}</Badge>
              {engagement?.certificate.eligible && (
                <Badge tone="live">
                  <Award className="h-3 w-3" /> Verified Contributor
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contribution Summary */}
      {isVolunteer && (
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricWidget
            label="Contribution Hours"
            value={engagement?.verified_hours ?? 0}
            decimals={1}
            suffix="h"
            icon={<Clock className="h-4 w-4" />}
          />
          <MetricWidget
            label="Completed Shifts"
            value={engagement?.completed_shifts ?? 0}
            icon={<Calendar className="h-4 w-4" />}
          />
          <MetricWidget
            label="Confirmed Bookings"
            value={signups.filter((s) => s.status === "CONFIRMED").length}
            accent="ivory"
            icon={<Award className="h-4 w-4" />}
          />
        </div>
      )}

      {/* Personal Information Form */}
      {isVolunteer && (
        <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-6 space-y-4">
          <h2 className="text-base font-bold text-[#F4F7F2]">Personal Information</h2>
          <div>
            <label htmlFor="profile-skills" className="block text-xs font-medium text-[#9BA99E] mb-1.5">
              Skills & Interests
            </label>
            <input
              id="profile-skills"
              value={skills}
              onChange={(e) => setSkills(e.target.value)}
              placeholder="e.g. First aid, check-in desk, logistics"
              className="w-full rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3.5 py-2.5 text-sm text-[#F4F7F2] focus:border-[#BEF264] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="profile-availability" className="block text-xs font-medium text-[#9BA99E] mb-1.5">
              Availability Notes
            </label>
            <input
              id="profile-availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Weekends and Friday evenings"
              className="w-full rounded-xl border border-[rgba(244,247,242,0.08)] bg-[#070E0A] px-3.5 py-2.5 text-sm text-[#F4F7F2] focus:border-[#BEF264] focus:outline-none"
            />
          </div>
          <Button onClick={() => updateProfile.mutate()} disabled={updateProfile.isPending}>
            {updateProfile.isPending ? "Saving..." : "Save Profile"}
          </Button>
        </div>
      )}

      {/* Contribution History */}
      <div className="rounded-2xl border border-[rgba(244,247,242,0.08)] bg-[#0E1A13] p-6 space-y-4">
        <h2 className="text-base font-bold text-[#F4F7F2]">Contribution History</h2>
        {signups.length === 0 ? (
          <EmptyState title="No history yet" description="Your booked and completed shifts will appear here." />
        ) : (
          <div className="space-y-2.5">
            {signups.slice(0, 10).map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(244,247,242,0.06)] bg-[#070E0A] p-3.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[#F4F7F2]">{s.shift_title}</div>
                  <div className="text-[#9BA99E]">
                    {s.event_title} • {s.zone_name}
                  </div>
                </div>
                <Badge tone={s.status === "CONFIRMED" ? "live" : "neutral"}>
                  {s.status === "CONFIRMED" ? "Booked" : "Cancelled"}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
