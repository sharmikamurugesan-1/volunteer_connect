# Real-Time Architecture (Django Channels + WebSockets + Redis)

**Project:** `VolunteerConnect - Live Shift Planner`  
**SRS Reference:** FR-04, FR-05, FR-06, Section 6 (Live Behavior), CP-4 (Two-Browser Live Demo)  

---

## 1. Transport & Infrastructure

- **ASGI Server:** `Daphne` (or `Uvicorn`) serving both HTTP (`/api/v1/*`) and WebSocket (`/ws/live/`) traffic.
- **Channel Layer:** `channels_redis.core.RedisChannelLayer` backed by Redis.
- **Justification (FR-04 / Viva):** WebSockets provide sub-second, bidirectional push updates without polling overhead, enabling two browsers to see simultaneous last-seat vacancy updates, capacity reductions, and schedule-change notifications instantaneously.

---

## 2. WebSocket Connection & Authentication

- **Endpoint:** `wss://<host>/ws/live/` (or `ws://localhost:8000/ws/live/` in local dev).
- **Authentication:** `AuthMiddlewareStack` reads the Django HTTP-only session cookie during the WebSocket handshake.
  - If `scope["user"].is_anonymous`: reject connection immediately (`close(code=4401)`).
  - If `user.is_active` is `False` or `user.approval_status == 'SUSPENDED'`: reject (`close(code=4403)`).

### 2.1 Authenticated WebSocket Groups & Access Restrictions
Upon successful connection, the `LiveSyncConsumer` subscribes the socket **only** to authorized groups:

| Group Name | Who Can Join | Events Broadcasted |
| :--- | :--- | :--- |
| `user_{user_id}` | Only that authenticated user | `notification.created`, `role.updated`, `signup.personal_update` |
| `event_{event_id}` | Authenticated users viewing a `PUBLISHED` event, or its Owner `ORGANIZER` / `ADMIN` | `shift.created`, `shift.updated` (vacancies, capacity, time, status), `announcement.created` |
| `zone_{zone_id}` | Assigned `ZONE_LEAD`, Event `ORGANIZER`, `ADMIN`, or Volunteers with `CONFIRMED` signup in zone | `attendance.updated`, `announcement.created`, `shift.updated` |
| `admin_live_feed` | Strictly `ADMIN` role only | `audit.created`, `system.alert` |

Clients can request dynamic subscription to `event_{event_id}` when opening an Event/Explore page (`{"action": "subscribe_event", "event_id": "..."}`); the consumer verifies server-side permissions before calling `channel_layer.group_add(...)`.

---

## 3. Event Payload Schema

Every WebSocket message includes a monotonic server timestamp (`server_ts`) and event type:
```json
{
  "type": "shift.updated",
  "server_ts": "2026-11-28T14:35:12.418Z",
  "payload": {
    "shift_id": "uuid",
    "shift_code": "SHF-0001",
    "event_id": "uuid",
    "zone_id": "uuid",
    "capacity": 6,
    "confirmed_count": 6,
    "vacancies": 0,
    "is_over_capacity": false,
    "status": "PUBLISHED",
    "version": 12
  }
}
```

### Supported Real-Time Events
1. `shift.created` / `shift.updated` — Triggered on shift publish, capacity change, time change, signup, or withdrawal (`transaction.on_commit`).
2. `signup.personal_update` — Confirms or updates the volunteer's own registration list.
3. `attendance.updated` — Updates live headcounts on Zone Lead and Organizer dashboards.
4. `announcement.created` — Pushes urgent/info announcements to target event/zone clients.
5. `notification.created` — Increments unread bell counter and triggers toast alert.
6. `ping` / `pong` — Application-level heartbeat every `20s`.

---

## 4. Connection Status, Reconnection & Stale-Data Handling (FR-04, FR-06, CP-4)

```mermaid
stateDiagram-v2
    [*] --> Connecting
    Connecting --> Connected: Handshake OK + Initial Sync
    Connected --> Reconnecting: Socket Close / Missed 2x Heartbeat (45s)
    Reconnecting --> Connected: Exponential Backoff Success + REST Resync
    Reconnecting --> Disconnected: Max Retries Exceeded (or Offline)
    Disconnected --> Connecting: Manual "Retry Now" or Online Event
```

1. **Last Successful Update Indicator:** The top bar continuously displays `Live • Last updated HH:MM:SS` updated on every valid REST response or WebSocket message.
2. **Stale-Data Banner:** Whenever the WebSocket enters `Reconnecting` or `Disconnected`, the UI immediately renders a high-visibility Amber/Red banner:
   > *"Live connection lost. Displayed vacancies and schedules may be stale (last updated HH:MM:SS). Attempting to reconnect..."* + **[Retry Now]** button.
3. **Automatic State Resync on Reconnect:** On every reconnect, the client automatically invalidates and refetches active REST queries (`/api/v1/shifts/`, `/api/v1/notifications/`, etc.) so any events missed during the outage are reconciled cleanly.
4. **Version Guard:** If a `shift.updated` message arrives with `payload.version <= local_shift.version`, the client ignores the out-of-order message.
