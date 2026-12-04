export type UserRole = "VOLUNTEER" | "ORGANIZER" | "ZONE_LEAD" | "ADMINISTRATOR";
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export interface User {
  id: string;
  user_code: string;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  approval_status: ApprovalStatus;
  is_active: boolean;
  redirect_portal: string;
  created_at: string;
  updated_at: string;
}

export interface VolunteerProfile {
  id: string;
  volunteer_code: string;
  user_code?: string;
  full_name?: string;
  email?: string;
  approval_status?: ApprovalStatus;
  skills_summary: string;
  availability_notes: string;
  emergency_contact_label?: string;
}

export interface EventItem {
  id: string;
  event_code: string;
  organizer: string;
  organizer_name: string;
  organizer_code: string;
  title: string;
  description: string;
  location_name: string;
  start_at: string;
  end_at: string;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";
  zone_count: number;
  shift_count: number;
}

export interface ZoneItem {
  id: string;
  zone_code: string;
  event: string;
  event_code: string;
  event_title: string;
  zone_lead: string | null;
  zone_lead_name: string | null;
  name: string;
  description: string;
}

export interface ShiftItem {
  id: string;
  shift_code: string;
  event: string;
  event_code: string;
  event_title: string;
  zone: string;
  zone_code: string;
  zone_name: string;
  title: string;
  start_at: string;
  end_at: string;
  capacity: number;
  confirmed_count: number;
  vacancies: number;
  is_over_capacity: boolean;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED" | "COMPLETED";
  version: number;
}

export interface SignupItem {
  id: string;
  signup_code: string;
  shift: string;
  shift_code: string;
  shift_title: string;
  shift_start_at: string;
  shift_end_at: string;
  event_id: string;
  event_title: string;
  zone_name: string;
  volunteer: string;
  volunteer_code: string;
  volunteer_name: string;
  status: "CONFIRMED" | "WITHDRAWN" | "REJECTED" | "CANCELLED";
  signed_up_at: string;
  withdrawn_at: string | null;
}

export interface AttendanceItem {
  id: string;
  attendance_code: string;
  signup: string;
  signup_code: string;
  volunteer_name: string;
  shift_code: string;
  shift_title: string;
  zone_name: string;
  status: "EXPECTED" | "CHECKED_IN" | "COMPLETED" | "NO_SHOW";
  checked_in_at: string | null;
  checked_out_at: string | null;
  notes: string;
}

export interface AnnouncementItem {
  id: string;
  announcement_code: string;
  event: string;
  event_title: string;
  zone: string | null;
  zone_name: string | null;
  author_name: string;
  title: string;
  body: string;
  priority: "INFO" | "WARNING" | "URGENT";
  created_at: string;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLogItem {
  id: string;
  actor_email: string | null;
  actor_code: string | null;
  actor_role: string;
  action: string;
  target_model: string;
  target_id: string;
  old_state: Record<string, unknown> | null;
  new_state: Record<string, unknown> | null;
  result: string;
  reason: string;
  created_at: string;
}

export interface ShiftConflictResult {
  shift_id: string;
  shift_code: string;
  vacancies: number;
  is_full: boolean;
  is_duplicate: boolean;
  has_overlap: boolean;
  conflicting_shift_code: string | null;
  can_signup: boolean;
}

export interface AnalyticsSummary {
  total_events: number;
  total_shifts: number;
  total_capacity: number;
  total_confirmed: number;
  fill_rate_pct: number;
  active_signups: number;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
