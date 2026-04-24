"""Tests for multi-language (English/Spanish) event support."""
import os
import pytest
import requests

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://invitation-dashboard.preview.emergentagent.com').rstrip('/')

created_event_ids = []


@pytest.fixture(scope="module", autouse=True)
def cleanup():
    yield
    for eid in created_event_ids:
        try:
            requests.delete(f"{BASE_URL}/api/events/{eid}", timeout=10)
        except Exception:
            pass


def _make_payload(name, language=None):
    p = {
        "name": name,
        "date": "2026-06-15",
        "time": "18:00",
        "location": {"title": "Test Venue", "subtitle": "Main Hall"},
        "couple_names": name,
    }
    if language is not None:
        p["language"] = language
    return p


class TestEventLanguage:
    def test_create_event_with_spanish_language(self):
        payload = _make_payload("TEST_ES_Event", language="es")
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        created_event_ids.append(data["id"])
        assert "language" in data, f"language field missing from POST response: {data}"
        assert data["language"] == "es", f"Expected 'es', got {data.get('language')}"

    def test_create_event_with_english_default(self):
        payload = _make_payload("TEST_EN_Event")  # no language => default
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        created_event_ids.append(data["id"])
        assert "language" in data
        assert data["language"] == "en", f"Default should be 'en', got {data.get('language')}"

    def test_create_event_with_explicit_english(self):
        payload = _make_payload("TEST_EN_Explicit", language="en")
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200, r.text
        data = r.json()
        created_event_ids.append(data["id"])
        assert data["language"] == "en"

    def test_get_event_returns_language_field_es(self):
        payload = _make_payload("TEST_ES_GetEvent", language="es")
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200
        event_id = r.json()["id"]
        created_event_ids.append(event_id)

        # GET by id
        r2 = requests.get(f"{BASE_URL}/api/events/{event_id}", timeout=15)
        assert r2.status_code == 200
        data = r2.json()
        assert "language" in data, f"GET /api/events/{{id}} missing language: keys={list(data.keys())}"
        assert data["language"] == "es", f"Persisted language wrong. Got {data.get('language')}. Full={data}"

    def test_get_invitation_returns_language_field(self):
        payload = _make_payload("TEST_Invitation_ES", language="es")
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200
        event_id = r.json()["id"]
        created_event_ids.append(event_id)

        # create guest
        gr = requests.post(
            f"{BASE_URL}/api/events/{event_id}/guests",
            json={"name": "TEST_Guest", "max_guests": 2},
            timeout=15,
        )
        assert gr.status_code == 200, gr.text
        unique_link = gr.json()["unique_link"]

        inv = requests.get(f"{BASE_URL}/api/invitation/{unique_link}", timeout=15)
        assert inv.status_code == 200
        data = inv.json()
        assert "event" in data
        assert "language" in data["event"], f"Invitation event missing language: {list(data['event'].keys())}"
        assert data["event"]["language"] == "es"

    def test_events_list_includes_language(self):
        r = requests.get(f"{BASE_URL}/api/events", timeout=15)
        assert r.status_code == 200
        events = r.json()
        # Find one of our created events
        found = [e for e in events if e.get("id") in created_event_ids]
        assert len(found) > 0, "Created events not in list"
        for e in found:
            assert "language" in e, f"Event {e.get('name')} missing language field"

    def test_update_event_language_field(self):
        # Create with en, update to es
        payload = _make_payload("TEST_Update_Lang", language="en")
        r = requests.post(f"{BASE_URL}/api/events", json=payload, timeout=15)
        assert r.status_code == 200
        event_id = r.json()["id"]
        created_event_ids.append(event_id)
        assert r.json()["language"] == "en"

        upd = requests.put(
            f"{BASE_URL}/api/events/{event_id}",
            json={"language": "es"},
            timeout=15,
        )
        assert upd.status_code == 200, upd.text
        assert upd.json()["language"] == "es", upd.json()

        # GET verifies persistence
        g = requests.get(f"{BASE_URL}/api/events/{event_id}", timeout=15)
        assert g.json()["language"] == "es"
