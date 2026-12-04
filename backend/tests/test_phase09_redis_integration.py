from datetime import timedelta
import pytest
from channels.db import database_sync_to_async
from channels.layers import get_channel_layer
from channels.testing import WebsocketCommunicator
from django.utils import timezone

from apps.accounts.models import User, UserRole
from apps.events.models import Event, EventStatus
from apps.realtime.broadcasters import broadcast_shift_updated
from apps.scheduling.models import Shift, ShiftStatus
from apps.zones.models import Zone
from config.asgi import application


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_real_redis_channel_layer_broadcasts_shift_update():
    """Verifies real RedisChannelLayer pub/sub delivery to authorized WebSocket clients."""
    channel_layer = get_channel_layer()
    assert "RedisChannelLayer" in channel_layer.__class__.__name__

    @database_sync_to_async
    def setup():
        org = User.objects.create_user("r_org", "r_org@test.local", "TestPass!2026", full_name="R Org", role=UserRole.ORGANIZER)
        vol = User.objects.create_user("r_vol", "r_vol@test.local", "TestPass!2026", full_name="R Vol", role=UserRole.VOLUNTEER)
        now = timezone.now()
        evt = Event.objects.create(
            organizer=org, title="Redis Live Event", location_name="Hall R",
            start_at=now + timedelta(days=1), end_at=now + timedelta(days=2), status=EventStatus.PUBLISHED,
        )
        zone = Zone.objects.create(event=evt, name="Zone R")
        shift = Shift.objects.create(
            event=evt, zone=zone, title="Redis Shift",
            start_at=evt.start_at + timedelta(hours=1), end_at=evt.start_at + timedelta(hours=3),
            capacity=4, status=ShiftStatus.PUBLISHED,
        )
        return vol, evt, shift

    vol, evt, shift = await setup()

    comm = WebsocketCommunicator(application, "/ws/live/", headers=[(b"origin", b"http://localhost:5173")])
    comm.scope["user"] = vol
    connected, _ = await comm.connect()
    assert connected is True
    await comm.receive_json_from()  # connection.established

    await comm.send_json_to({"action": "subscribe_event", "event_id": str(evt.id)})
    sub = await comm.receive_json_from()
    assert sub["type"] == "subscribed"

    # Trigger real Redis broadcast
    await database_sync_to_async(broadcast_shift_updated)(shift)
    msg = await comm.receive_json_from(timeout=5)
    assert msg["type"] == "shift.updated"
    assert msg["payload"]["shift_code"] == shift.shift_code
    assert msg["payload"]["vacancies"] == 4

    await comm.disconnect()
