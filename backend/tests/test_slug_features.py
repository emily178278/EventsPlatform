"""
Test suite for new slug-based URL features and password flash fix
Focus: Slug generation, by-slug endpoint, password handling
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestSlugGeneration:
    """Test slug generation from couple_names or event name"""
    
    def test_create_event_with_couple_names_generates_slug(self):
        """Slug should be generated from couple_names when provided"""
        payload = {
            "name": "TEST_Wedding Event",
            "couple_names": "John & Carolyn",
            "date": "2026-06-15",
            "time": "18:00",
            "location": {"title": "Test Venue", "subtitle": "123 Test St"}
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200, f"Failed to create event: {response.text}"
        
        data = response.json()
        assert "slug" in data, "Response should contain slug"
        assert data["slug"], "Slug should not be empty"
        # Slug should be derived from couple_names (john-carolyn pattern)
        assert "john" in data["slug"].lower() or "carolyn" in data["slug"].lower(), \
            f"Slug '{data['slug']}' should be derived from couple_names 'John & Carolyn'"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print(f"PASS: Event created with slug '{data['slug']}' from couple_names")
    
    def test_create_event_without_couple_names_uses_event_name(self):
        """Slug should be generated from event name when couple_names is empty"""
        payload = {
            "name": "TEST_Birthday Party",
            "couple_names": "",
            "date": "2026-07-20",
            "time": "14:00",
            "location": {"title": "Party Hall", "subtitle": ""}
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200, f"Failed to create event: {response.text}"
        
        data = response.json()
        assert "slug" in data
        assert "birthday" in data["slug"].lower() or "party" in data["slug"].lower(), \
            f"Slug '{data['slug']}' should be derived from event name 'TEST_Birthday Party'"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print(f"PASS: Event created with slug '{data['slug']}' from event name")
    
    def test_slug_uniqueness_with_counter(self):
        """Duplicate slugs should get counter suffix"""
        payload1 = {
            "name": "TEST_Unique Event",
            "couple_names": "Alice & Bob",
            "date": "2026-08-01",
            "time": "12:00",
            "location": {"title": "Venue 1", "subtitle": ""}
        }
        payload2 = {
            "name": "TEST_Another Event",
            "couple_names": "Alice & Bob",  # Same couple names
            "date": "2026-08-02",
            "time": "13:00",
            "location": {"title": "Venue 2", "subtitle": ""}
        }
        
        resp1 = requests.post(f"{BASE_URL}/api/events", json=payload1)
        assert resp1.status_code == 200
        event1 = resp1.json()
        
        resp2 = requests.post(f"{BASE_URL}/api/events", json=payload2)
        assert resp2.status_code == 200
        event2 = resp2.json()
        
        # Slugs should be different
        assert event1["slug"] != event2["slug"], \
            f"Slugs should be unique: '{event1['slug']}' vs '{event2['slug']}'"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event1['id']}")
        requests.delete(f"{BASE_URL}/api/events/{event2['id']}")
        print(f"PASS: Unique slugs generated: '{event1['slug']}' and '{event2['slug']}'")


class TestBySlugEndpoint:
    """Test GET /api/events/by-slug/{slug} endpoint"""
    
    def test_get_event_by_slug_success(self):
        """Should retrieve event by slug"""
        # Create event first
        payload = {
            "name": "TEST_Slug Lookup Event",
            "couple_names": "Test & Couple",
            "date": "2026-09-01",
            "time": "15:00",
            "location": {"title": "Test Location", "subtitle": ""}
        }
        create_resp = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert create_resp.status_code == 200
        created_event = create_resp.json()
        slug = created_event["slug"]
        
        # Get by slug
        get_resp = requests.get(f"{BASE_URL}/api/events/by-slug/{slug}")
        assert get_resp.status_code == 200, f"Failed to get event by slug: {get_resp.text}"
        
        fetched_event = get_resp.json()
        assert fetched_event["id"] == created_event["id"]
        assert fetched_event["name"] == payload["name"]
        assert fetched_event["slug"] == slug
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{created_event['id']}")
        print(f"PASS: Event retrieved by slug '{slug}'")
    
    def test_get_event_by_slug_not_found(self):
        """Should return 404 for non-existent slug"""
        response = requests.get(f"{BASE_URL}/api/events/by-slug/non-existent-slug-12345")
        assert response.status_code == 404, f"Expected 404, got {response.status_code}"
        print("PASS: 404 returned for non-existent slug")
    
    def test_by_slug_returns_has_password_field(self):
        """by-slug endpoint should return has_password field for password flash fix"""
        # Create event without password
        payload_no_pwd = {
            "name": "TEST_No Password Event",
            "couple_names": "NoPass & Test",
            "date": "2026-10-01",
            "time": "10:00",
            "location": {"title": "Venue", "subtitle": ""}
        }
        resp1 = requests.post(f"{BASE_URL}/api/events", json=payload_no_pwd)
        event_no_pwd = resp1.json()
        
        # Create event with password
        payload_with_pwd = {
            "name": "TEST_With Password Event",
            "couple_names": "WithPass & Test",
            "date": "2026-10-02",
            "time": "11:00",
            "location": {"title": "Venue", "subtitle": ""},
            "password": "secret123"
        }
        resp2 = requests.post(f"{BASE_URL}/api/events", json=payload_with_pwd)
        event_with_pwd = resp2.json()
        
        # Check by-slug returns has_password correctly
        get_no_pwd = requests.get(f"{BASE_URL}/api/events/by-slug/{event_no_pwd['slug']}")
        assert get_no_pwd.status_code == 200
        assert get_no_pwd.json()["has_password"] == False, "Event without password should have has_password=False"
        
        get_with_pwd = requests.get(f"{BASE_URL}/api/events/by-slug/{event_with_pwd['slug']}")
        assert get_with_pwd.status_code == 200
        assert get_with_pwd.json()["has_password"] == True, "Event with password should have has_password=True"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event_no_pwd['id']}")
        requests.delete(f"{BASE_URL}/api/events/{event_with_pwd['id']}")
        print("PASS: has_password field correctly returned by by-slug endpoint")


class TestPasswordHandling:
    """Test password-related functionality for flash fix"""
    
    def test_event_without_password_has_password_false(self):
        """Events created without password should have has_password=False"""
        payload = {
            "name": "TEST_No Password",
            "date": "2026-11-01",
            "time": "09:00",
            "location": {"title": "Venue", "subtitle": ""}
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        assert data["has_password"] == False, "has_password should be False when no password set"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print("PASS: Event without password has has_password=False")
    
    def test_event_with_password_has_password_true(self):
        """Events created with password should have has_password=True"""
        payload = {
            "name": "TEST_With Password",
            "date": "2026-11-02",
            "time": "10:00",
            "location": {"title": "Venue", "subtitle": ""},
            "password": "testpass123"
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        assert data["has_password"] == True, "has_password should be True when password is set"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print("PASS: Event with password has has_password=True")
    
    def test_verify_password_for_event_with_password(self):
        """Password verification should work for events with password"""
        payload = {
            "name": "TEST_Password Verify",
            "date": "2026-11-03",
            "time": "11:00",
            "location": {"title": "Venue", "subtitle": ""},
            "password": "correctpassword"
        }
        create_resp = requests.post(f"{BASE_URL}/api/events", json=payload)
        event = create_resp.json()
        
        # Correct password
        verify_correct = requests.post(
            f"{BASE_URL}/api/events/{event['id']}/verify-password",
            json={"password": "correctpassword"}
        )
        assert verify_correct.status_code == 200
        assert verify_correct.json()["valid"] == True, "Correct password should be valid"
        
        # Wrong password
        verify_wrong = requests.post(
            f"{BASE_URL}/api/events/{event['id']}/verify-password",
            json={"password": "wrongpassword"}
        )
        assert verify_wrong.status_code == 200
        assert verify_wrong.json()["valid"] == False, "Wrong password should be invalid"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event['id']}")
        print("PASS: Password verification works correctly")
    
    def test_verify_password_for_event_without_password(self):
        """Events without password should always return valid=True"""
        payload = {
            "name": "TEST_No Password Verify",
            "date": "2026-11-04",
            "time": "12:00",
            "location": {"title": "Venue", "subtitle": ""}
        }
        create_resp = requests.post(f"{BASE_URL}/api/events", json=payload)
        event = create_resp.json()
        
        # Any password should be valid for events without password
        verify_resp = requests.post(
            f"{BASE_URL}/api/events/{event['id']}/verify-password",
            json={"password": "anypassword"}
        )
        assert verify_resp.status_code == 200
        assert verify_resp.json()["valid"] == True, "Events without password should always return valid=True"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event['id']}")
        print("PASS: Events without password always return valid=True")


class TestSlugUpdateOnEdit:
    """Test slug updates when event is edited"""
    
    def test_slug_updates_when_couple_names_changed(self):
        """Slug should update when couple_names is changed"""
        # Create event
        payload = {
            "name": "TEST_Original Event",
            "couple_names": "Original & Names",
            "date": "2026-12-01",
            "time": "14:00",
            "location": {"title": "Venue", "subtitle": ""}
        }
        create_resp = requests.post(f"{BASE_URL}/api/events", json=payload)
        event = create_resp.json()
        original_slug = event["slug"]
        
        # Update couple_names
        update_resp = requests.put(
            f"{BASE_URL}/api/events/{event['id']}",
            json={"couple_names": "New & Names"}
        )
        assert update_resp.status_code == 200
        updated_event = update_resp.json()
        
        # Slug should be different
        assert updated_event["slug"] != original_slug, \
            f"Slug should change when couple_names changes: '{original_slug}' -> '{updated_event['slug']}'"
        assert "new" in updated_event["slug"].lower(), \
            f"New slug '{updated_event['slug']}' should reflect new couple_names"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event['id']}")
        print(f"PASS: Slug updated from '{original_slug}' to '{updated_event['slug']}'")


class TestExistingEvents:
    """Test existing events in the database"""
    
    def test_existing_events_have_slugs(self):
        """All events should have slugs (auto-migration)"""
        response = requests.get(f"{BASE_URL}/api/events")
        assert response.status_code == 200
        
        events = response.json()
        for event in events:
            assert "slug" in event, f"Event {event.get('name')} missing slug field"
            assert event["slug"], f"Event {event.get('name')} has empty slug"
        
        print(f"PASS: All {len(events)} events have slugs")
    
    def test_existing_event_by_slug_john_carolyn(self):
        """Test accessing existing john-carolyn event by slug"""
        # First get all events to find the slug
        events_resp = requests.get(f"{BASE_URL}/api/events")
        events = events_resp.json()
        
        john_carolyn_event = None
        for event in events:
            if "john" in event.get("slug", "").lower() or "carolyn" in event.get("name", "").lower():
                john_carolyn_event = event
                break
        
        if john_carolyn_event:
            slug = john_carolyn_event["slug"]
            by_slug_resp = requests.get(f"{BASE_URL}/api/events/by-slug/{slug}")
            assert by_slug_resp.status_code == 200, f"Failed to get event by slug '{slug}'"
            print(f"PASS: Existing event accessible by slug '{slug}'")
        else:
            print("SKIP: john-carolyn event not found in database")


class TestGuestCRUDWithSlug:
    """Test guest operations work with slug-based event access"""
    
    def test_guest_crud_after_slug_resolution(self):
        """Guest CRUD should work after resolving event by slug"""
        # Create event
        payload = {
            "name": "TEST_Guest CRUD Event",
            "couple_names": "Guest & Test",
            "date": "2026-12-15",
            "time": "16:00",
            "location": {"title": "Venue", "subtitle": ""}
        }
        create_resp = requests.post(f"{BASE_URL}/api/events", json=payload)
        event = create_resp.json()
        slug = event["slug"]
        
        # Resolve slug to get event ID
        by_slug_resp = requests.get(f"{BASE_URL}/api/events/by-slug/{slug}")
        resolved_event = by_slug_resp.json()
        event_id = resolved_event["id"]
        
        # Create guest using event_id
        guest_payload = {
            "name": "TEST_Guest Name",
            "email": "test@example.com",
            "notes": "Test notes",
            "max_guests": 2
        }
        guest_resp = requests.post(f"{BASE_URL}/api/events/{event_id}/guests", json=guest_payload)
        assert guest_resp.status_code == 200, f"Failed to create guest: {guest_resp.text}"
        guest = guest_resp.json()
        
        # Get guests
        get_guests_resp = requests.get(f"{BASE_URL}/api/events/{event_id}/guests")
        assert get_guests_resp.status_code == 200
        guests = get_guests_resp.json()
        assert len(guests) >= 1
        
        # Update guest
        update_resp = requests.put(
            f"{BASE_URL}/api/events/{event_id}/guests/{guest['id']}",
            json={"name": "Updated Guest Name"}
        )
        assert update_resp.status_code == 200
        
        # Delete guest
        delete_resp = requests.delete(f"{BASE_URL}/api/events/{event_id}/guests/{guest['id']}")
        assert delete_resp.status_code == 200
        
        # Cleanup event
        requests.delete(f"{BASE_URL}/api/events/{event_id}")
        print("PASS: Guest CRUD works with slug-resolved event ID")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
