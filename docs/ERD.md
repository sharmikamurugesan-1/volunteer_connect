# Entity Relationship Diagram (ERD) — VolunteerConnect

**Project:** `VolunteerConnect - Live Shift Planner`  
**Database Engine:** PostgreSQL 16+ (Normalized 3NF Schema)  
**SRS Entities Included:** `Event`, `Shift`, `Volunteer`, `Signup`, `Zone`, `Attendance`, `Announcement`  
**Supporting Entities:** `User` (Django Custom User), `AuditLog` (`FR-07`), `Notification` (`BR-07`), `IdempotencyRecord` (`FR-05`)  

---

## 1. Complete Entity Relationship Diagram

```mermaid
erDiagram
    USER ||--o| VOLUNTEER : "has profile"
    USER ||--o{ EVENT : "organizes"
    USER ||--o{ ZONE : "leads (zone_lead)"
    USER ||--o{ ANNOUNCEMENT : "authors"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ AUDIT_LOG : "acts_as"
    USER ||--o{ IDEMPOTENCY_RECORD : "submits"

    EVENT ||--|{ ZONE : "contains"
    EVENT ||--o{ SHIFT : "schedules"
    EVENT ||--o{ ANNOUNCEMENT : "scopes"

    ZONE ||--o{ SHIFT : "hosts"
    ZONE ||--o{ ANNOUNCEMENT : "targets"

    SHIFT ||--o{ SIGNUP : "receives"
    VOLUNTEER ||--o{ SIGNUP : "books"

    SIGNUP ||--o| ATTENDANCE : "tracks"

    USER {
        uuid id PK
        string user_code UK "USR-0001"
        string email UK
        string full_name
        string role "VOLUNTEER|ORGANIZER|ZONE_LEAD|ADMIN"
        string approval_status "PENDING|APPROVED|REJECTED|SUSPENDED"
        boolean is_active
        datetime created_at
        datetime updated_at
    }

    VOLUNTEER {
        uuid id PK
        uuid user_id FK,UK
        string volunteer_code UK "VOL-0001"
        string skills_summary
        string availability_notes
        string emergency_contact_label "Synthetic label only"
        datetime created_at
        datetime updated_at
    }

    EVENT {
        uuid id PK
        string event_code UK "EVT-0001"
        uuid organizer_id FK
        string title
        text description
        string location_name
        datetime start_at
        datetime end_at
        string status "DRAFT|PUBLISHED|CANCELLED|COMPLETED"
        datetime created_at
        datetime updated_at
    }

    ZONE {
        uuid id PK
        string zone_code UK "ZON-0001"
        uuid event_id FK
        uuid zone_lead_id FK "Nullable"
        string name
        text description
        datetime created_at
        datetime updated_at
    }

    SHIFT {
        uuid id PK
        string shift_code UK "SHF-0001"
        uuid event_id FK
        uuid zone_id FK
        string title
        datetime start_at
        datetime end_at
        integer capacity "Check >= 1"
        integer confirmed_count "Check >= 0"
        boolean is_over_capacity "True if capacity reduced below confirmed_count"
        string status "DRAFT|PUBLISHED|CANCELLED|COMPLETED"
        integer version "Optimistic lock counter"
        datetime created_at
        datetime updated_at
    }

    SIGNUP {
        uuid id PK
        string signup_code UK "SGN-0001"
        uuid shift_id FK
        uuid volunteer_id FK
        string status "CONFIRMED|WITHDRAWN|REJECTED|CANCELLED"
        string idempotency_key "Nullable, indexed"
        datetime signed_up_at
        datetime withdrawn_at "Nullable"
        datetime created_at
        datetime updated_at
    }

    ATTENDANCE {
        uuid id PK
        string attendance_code UK "ATT-0001"
        uuid signup_id FK,UK
        string status "EXPECTED|CHECKED_IN|COMPLETED|NO_SHOW"
        datetime checked_in_at "Nullable"
        datetime checked_out_at "Nullable"
        uuid recorded_by_id FK "Nullable"
        text notes
        datetime created_at
        datetime updated_at
    }

    ANNOUNCEMENT {
        uuid id PK
        string announcement_code UK "ANN-0001"
        uuid event_id FK
        uuid zone_id FK "Nullable (event-wide if null)"
        uuid author_id FK
        string title
        text body
        string priority "INFO|WARNING|URGENT"
        datetime created_at
        datetime updated_at
    }

    NOTIFICATION {
        uuid id PK
        uuid recipient_id FK
        string category "SCHEDULE_CHANGE|CAPACITY_ALERT|SIGNUP_UPDATE|ROLE_APPROVAL|ANNOUNCEMENT"
        string title
        text message
        string target_model "Nullable"
        string target_id "Nullable"
        boolean is_read
        datetime read_at "Nullable"
        datetime created_at
    }

    AUDIT_LOG {
        uuid id PK
        uuid actor_id FK "Nullable for system"
        string actor_role
        string action "CREATE|UPDATE|SIGNUP|WITHDRAW|CAPACITY_CHANGE|ROLE_APPROVE|ATTENDANCE_MARK|REJECTED_ACTION"
        string target_model
        string target_id
        jsonb old_state "Nullable"
        jsonb new_state "Nullable"
        string result "SUCCESS|REJECTED_OVERLAP|REJECTED_CAPACITY|REJECTED_FORBIDDEN|FAILED"
        string reason "Nullable"
        datetime created_at
    }

    IDEMPOTENCY_RECORD {
        uuid id PK
        uuid user_id FK
        string key
        string request_path
        string request_hash
        integer response_status
        jsonb response_body
        datetime created_at
        datetime expires_at
    }
```

---

## 2. Key Relationship & Integrity Rules

1. **Predictable IDs (`FR-02`):** Every primary domain entity uses a `UUID` primary key for non-enumerable API URLs **plus** a human-readable, predictable sequential code (`EVT-0001`, `ZON-0001`, `SHF-0001`, `VOL-0001`, `SGN-0001`, `ATT-0001`, `ANN-0001`) generated deterministically for audit logs, seed data, and UI display.
2. **Zone-Event Coupling:** `Shift.event_id` must match `Shift.zone.event_id` (enforced via model `clean()` and serializer validation).
3. **One Active Signup per Volunteer-Shift Pair:** Partial unique constraint on `Signup(volunteer_id, shift_id)` where `status = 'CONFIRMED'` prevents duplicate active registrations while allowing re-signup if a volunteer previously withdrew.
4. **Immutable Audit Trail (`FR-07`):** `AuditLog` has no `updated_at` and no API/admin delete or update endpoints.
5. **Privacy Guardrail (SRS Section 6):** `User` and `Volunteer` intentionally omit Aadhaar, government IDs, health details, financial details, and personal home addresses.
