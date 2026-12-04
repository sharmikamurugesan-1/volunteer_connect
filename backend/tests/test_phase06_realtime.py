from datetime import timedelta
import pytest
from channels.db import database_sync_to_async
from channels.testing import WebsocketCommunicator
from django.utils import timezone

from apps.accounts.models import User, UserRole
from apps.events.models import Event, EventStatus
from apps.zones.models import Zone
from config.asgi import application


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_unauthenticated_websocket_rejected():
    communicator = WebsocketCommunicator(
        application,
        "/ws/live/",
        headers=[(b"origin", b"http://localhost:5173")],
    )
    connected, _ = await communicator.connect()
    assert connected is False


@pytest.mark.asyncio
@pytest.mark.django_db(transaction=True)
async def test_authenticated_websocket_ping_and_group_authorization():
    @database_sync_to_async
    def setup_data():
        org = User.objects.create_user("ws_org", "ws_org@test.local", "TestPass!2026", full_name="WS Org", role=UserRole.ORGANIZER)
        vol = User.objects.create_user("ws_vol", "ws_vol@test.local", "TestPass!2026", full_name="WS Vol", role=UserRole.VOLUNTEER)
        now = timezone.now()
        draft_evt = Event.objects.create(
            organizer=org, title="Draft Private", location_name="H1",
            start_at=now + timedelta(days=1), end_at=now + timedelta(days=2), status=EventStatus.DRAFT,
        )
        pub_evt = Event.objects.create(
            organizer=org, title="Public Event", location_name="H2",
            start_at=now + timedelta(days=3), end_at=now + timedelta(days=4), status=EventStatus.PUBLISHED,
        )
        zone = Zone.objects.create(event=draft_evt, name="Private Zone")
        return vol, draft_evt, pub_evt, zone

    vol, draft_evt, pub_evt, zone = await setup_data()

    communicator = WebsocketCommunicator(
        application,
        "/ws/live/",
        headers=[(b"origin", b"http://localhost:5173")],
    )
    communicator.scope["user"] = vol
    connected, _ = await communicator.connect()
    assert connected is True

    welcome = await communicator.receive_json_from()
    assert welcome["type"] == "connection.established"

    # Heartbeat ping/pong
    await communicator.send_json_to({"action": "ping"})
    pong = await communicator.receive_json_from()
    assert pong["type"] == "pong"

    # Volunteer allowed to subscribe to PUBLISHED event
    await communicator.send_json_to({"action": "subscribe_event", "event_id": str(pub_evt.id)})
    sub_ok = await communicator.receive_json_from()
    assert sub_ok["type"] == "subscribed"

    # Volunteer FORBIDDEN from subscribing to DRAFT event or unauthorized zone
    await communicator.send_json_to({"action": "subscribe_event", "event_id": str(draft_evt.id)})
    sub_err = await communicator.receive_json_from()
    assert sub_err["type"] == "error"
    assert sub_err["payload"]["code"] == "FORBIDDEN_GROUP"

    await communicator.send_json_to({"action": "subscribe_zone", "zone_id": str(zone.id)})
    zone_err = await communicator.receive_json_from()
    assert zone_err["type"] == "error"
    assert zone_err["payload"]["code"] == "FORBIDDEN_GROUP"

    await communicator.disconnect()
