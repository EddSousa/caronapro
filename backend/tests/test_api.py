"""Backend tests for Carona Eventos API"""
import os
import json
import asyncio
import pytest
import requests
import websockets

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "https://event-carpool-1.preview.emergentagent.com").rstrip("/")
WS_URL = BASE_URL.replace("https://", "wss://").replace("http://", "ws://")


@pytest.fixture
def s():
    sess = requests.Session()
    sess.headers.update({"Content-Type": "application/json"})
    return sess


# ---------- Events ----------
def test_events_no_filter(s):
    r = s.get(f"{BASE_URL}/api/events")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, list) and len(data) >= 5
    ids = [e["id"] for e in data]
    for x in ["evt-001", "evt-002", "evt-003", "evt-004", "evt-005"]:
        assert x in ids


def test_events_filter_today(s):
    r = s.get(f"{BASE_URL}/api/events", params={"filter": "today"})
    assert r.status_code == 200
    data = r.json()
    assert all(e["id"] in ("evt-001", "evt-002") for e in data)


def test_events_filter_tomorrow(s):
    r = s.get(f"{BASE_URL}/api/events", params={"filter": "tomorrow"})
    assert r.status_code == 200
    ids = [e["id"] for e in r.json()]
    assert "evt-003" in ids


def test_events_filter_next10(s):
    r = s.get(f"{BASE_URL}/api/events", params={"filter": "next10"})
    assert r.status_code == 200
    assert len(r.json()) >= 5


def test_events_search(s):
    r = s.get(f"{BASE_URL}/api/events", params={"q": "Rock"})
    assert r.status_code == 200
    data = r.json()
    assert any("Rock" in e["name"] for e in data)


def test_event_detail(s):
    r = s.get(f"{BASE_URL}/api/events/evt-001")
    assert r.status_code == 200
    assert r.json()["id"] == "evt-001"


def test_event_detail_404(s):
    r = s.get(f"{BASE_URL}/api/events/does-not-exist")
    assert r.status_code == 404


# ---------- Rides ----------
def test_rides_by_event(s):
    r = s.get(f"{BASE_URL}/api/rides", params={"event_id": "evt-001"})
    assert r.status_code == 200
    data = r.json()
    assert len(data) >= 2
    assert all(rd["event_id"] == "evt-001" for rd in data)


def test_rides_filter_driver(s):
    r = s.get(f"{BASE_URL}/api/rides", params={"event_id": "evt-001", "type": "driver"})
    assert r.status_code == 200
    assert all(rd["type"] == "driver" for rd in r.json())


def test_rides_filter_passenger(s):
    r = s.get(f"{BASE_URL}/api/rides", params={"event_id": "evt-001", "type": "passenger"})
    assert r.status_code == 200
    assert all(rd["type"] == "passenger" for rd in r.json())


def test_ride_detail(s):
    r = s.get(f"{BASE_URL}/api/rides/ride-001")
    assert r.status_code == 200
    assert r.json()["id"] == "ride-001"


def test_create_driver_ride(s):
    payload = {
        "event_id": "evt-002",
        "type": "driver",
        "location": "TEST_Origem - SP",
        "time": "10:00",
        "seats": 3,
        "price": 50.0,
        "ride_type": "one_way",
        "notes": "TEST_driver",
    }
    r = s.post(f"{BASE_URL}/api/rides", json=payload)
    assert r.status_code == 200
    rd = r.json()
    assert rd["type"] == "driver" and rd["seats"] == 3 and rd["price"] == 50.0
    rid = rd["id"]

    # Verify GET
    g = s.get(f"{BASE_URL}/api/rides/{rid}")
    assert g.status_code == 200
    # Verify in list
    lst = s.get(f"{BASE_URL}/api/rides", params={"event_id": "evt-002"}).json()
    assert any(x["id"] == rid for x in lst)


def test_create_passenger_ride(s):
    payload = {
        "event_id": "evt-003",
        "type": "passenger",
        "location": "TEST_Pinheiros",
        "time": "11:00",
        "ride_type": "round_trip",
        "flexible_pickup": True,
    }
    r = s.post(f"{BASE_URL}/api/rides", json=payload)
    assert r.status_code == 200
    rd = r.json()
    assert rd["type"] == "passenger"
    assert rd["seats"] is None and rd["price"] is None
    assert rd["flexible_pickup"] is True


def test_create_ride_invalid_event(s):
    r = s.post(f"{BASE_URL}/api/rides", json={
        "event_id": "evt-NOPE", "type": "driver", "location": "x", "time": "10:00"
    })
    assert r.status_code == 404


# ---------- Me ----------
def test_me(s):
    r = s.get(f"{BASE_URL}/api/me")
    assert r.status_code == 200
    u = r.json()
    assert u["id"] == "demo-user-001" and u["name"] == "Você"


# ---------- Chat ----------
def test_chat_messages_empty(s):
    r = s.get(f"{BASE_URL}/api/chat/ride-XYZ-empty/messages")
    assert r.status_code == 200
    assert r.json() == []


def test_chat_confirm(s):
    r = s.post(f"{BASE_URL}/api/chat/ride-001/confirm")
    assert r.status_code == 200
    msg = r.json()
    assert msg["is_system"] is True
    # Verify ride confirmed
    g = s.get(f"{BASE_URL}/api/rides/ride-001").json()
    assert g["confirmed"] is True


def test_websocket_chat():
    async def run():
        ride_id = "ride-002"
        url = f"{WS_URL}/api/ws/chat/{ride_id}"
        async with websockets.connect(url) as ws:
            await ws.send(json.dumps({
                "user_id": "demo-user-001",
                "user_name": "Você",
                "text": "TEST_hello via ws"
            }))
            recv = await asyncio.wait_for(ws.recv(), timeout=10)
            data = json.loads(recv)
            assert data["text"] == "TEST_hello via ws"
            assert data["ride_id"] == ride_id
        # Verify persistence
        r = requests.get(f"{BASE_URL}/api/chat/{ride_id}/messages")
        assert r.status_code == 200
        texts = [m["text"] for m in r.json()]
        assert "TEST_hello via ws" in texts

    asyncio.get_event_loop().run_until_complete(run())
