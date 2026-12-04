from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.utils import timezone

from apps.accounts.models import ApprovalStatus, UserRole
from apps.events.models import Event, EventStatus
from apps.signups.models import SignupStatus
from apps.zones.models import Zone


class LiveSyncConsumer(AsyncJsonWebsocketConsumer):
    """Authenticated WebSocket consumer with strict server-side group authorization."""

    async def connect(self):
        user = self.scope.get("user")
        if not user or not user.is_authenticated:
            await self.close(code=4401)
            return
        if not user.is_active or user.approval_status == ApprovalStatus.SUSPENDED:
            await self.close(code=4403)
            return

        self.user = user
        self.joined_groups: set[str] = set()

        await self.accept()

        # Personal notification/signup channel
        await self._join_group(f"user_{user.id}")

        # Admin-only live audit feed
        if user.role == UserRole.ADMINISTRATOR and user.approval_status == ApprovalStatus.APPROVED:
            await self._join_group("admin_live_feed")

        await self.send_json(
            {
                "type": "connection.established",
                "server_ts": timezone.now().isoformat(),
                "payload": {"user_code": user.user_code, "role": user.role},
            }
        )

    async def disconnect(self, close_code):
        for group in list(getattr(self, "joined_groups", [])):
            await self.channel_layer.group_discard(group, self.channel_name)

    async def _join_group(self, group_name: str):
        if group_name not in self.joined_groups:
            await self.channel_layer.group_add(group_name, self.channel_name)
            self.joined_groups.add(group_name)

    @database_sync_to_async
    def _can_subscribe_event(self, event_id: str) -> bool:
        try:
            event = Event.objects.get(pk=event_id)
        except (Event.DoesNotExist, ValueError):
            return False
        if self.user.role == UserRole.ADMINISTRATOR:
            return True
        if self.user.role == UserRole.ORGANIZER and event.organizer_id == self.user.id:
            return True
        if event.status == EventStatus.PUBLISHED:
            return True
        if self.user.role == UserRole.ZONE_LEAD:
            return event.zones.filter(zone_lead=self.user).exists()
        return False

    @database_sync_to_async
    def _can_subscribe_zone(self, zone_id: str) -> bool:
        try:
            zone = Zone.objects.select_related("event").get(pk=zone_id)
        except (Zone.DoesNotExist, ValueError):
            return False
        if self.user.role == UserRole.ADMINISTRATOR:
            return True
        if self.user.role == UserRole.ORGANIZER and zone.event.organizer_id == self.user.id:
            return True
        if self.user.role == UserRole.ZONE_LEAD and zone.zone_lead_id == self.user.id:
            return True
        if self.user.role == UserRole.VOLUNTEER:
            return zone.shifts.filter(signups__volunteer__user=self.user, signups__status=SignupStatus.CONFIRMED).exists()
        return False

    async def receive_json(self, content, **kwargs):
        action = content.get("action")
        if action == "ping":
            await self.send_json({"type": "pong", "server_ts": timezone.now().isoformat(), "payload": {}})
            return

        if action == "subscribe_event":
            event_id = str(content.get("event_id", ""))
            if await self._can_subscribe_event(event_id):
                await self._join_group(f"event_{event_id}")
                await self.send_json({"type": "subscribed", "server_ts": timezone.now().isoformat(), "payload": {"group": f"event_{event_id}"}})
            else:
                await self.send_json({"type": "error", "server_ts": timezone.now().isoformat(), "payload": {"code": "FORBIDDEN_GROUP", "message": "Not authorized for this event channel."}})
            return

        if action == "subscribe_zone":
            zone_id = str(content.get("zone_id", ""))
            if await self._can_subscribe_zone(zone_id):
                await self._join_group(f"zone_{zone_id}")
                await self.send_json({"type": "subscribed", "server_ts": timezone.now().isoformat(), "payload": {"group": f"zone_{zone_id}"}})
            else:
                await self.send_json({"type": "error", "server_ts": timezone.now().isoformat(), "payload": {"code": "FORBIDDEN_GROUP", "message": "Not authorized for this zone channel."}})
            return

        await self.send_json({"type": "error", "server_ts": timezone.now().isoformat(), "payload": {"code": "UNKNOWN_ACTION", "message": "Unsupported WebSocket action."}})

    async def broadcast_event(self, event):
        await self.send_json(
            {
                "type": event["event_type"],
                "server_ts": event["server_ts"],
                "payload": event["payload"],
            }
        )
