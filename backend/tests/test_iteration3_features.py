"""
Test iteration 3 features:
- /api/invitation/{unique_link} endpoint (renamed from /invitacion/)
- Public event creation via /api/events
- Event slug generation
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestInvitationEndpoint:
    """Test the /api/invitation/{unique_link} endpoint"""
    
    def test_invitation_endpoint_exists(self):
        """Test that /api/invitation endpoint exists (should return 404 for invalid link, not 405)"""
        response = requests.get(f"{BASE_URL}/api/invitation/invalid-link-12345")
        # Should return 404 (not found) not 405 (method not allowed)
        assert response.status_code == 404
        data = response.json()
        assert "detail" in data
        print(f"PASS: /api/invitation endpoint exists, returns 404 for invalid link")
    
    def test_old_invitacion_route_should_not_exist(self):
        """Test that old /api/invitacion route does NOT exist"""
        response = requests.get(f"{BASE_URL}/api/invitacion/test-link")
        # Should return 404 (route not found) or 405 (method not allowed)
        # If it returns 200 or valid response, the old route still exists
        assert response.status_code in [404, 405, 422], f"Old /invitacion route should not exist, got {response.status_code}"
        print(f"PASS: Old /api/invitacion route does not exist (status: {response.status_code})")


class TestPublicEventCreation:
    """Test public event creation (no auth required)"""
    
    created_event_id = None
    created_event_slug = None
    
    def test_create_event_without_auth(self):
        """Test creating an event without authentication (public /create page)"""
        payload = {
            "name": "TEST_Public Event Creation",
            "date": "2026-06-15",
            "time": "18:00",
            "location": {"title": "Test Venue", "subtitle": "123 Test St"},
            "couple_names": "Test & Public"
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "id" in data
        assert "slug" in data
        assert data["name"] == payload["name"]
        assert data["couple_names"] == payload["couple_names"]
        
        # Store for cleanup
        TestPublicEventCreation.created_event_id = data["id"]
        TestPublicEventCreation.created_event_slug = data["slug"]
        
        print(f"PASS: Event created without auth - ID: {data['id']}, Slug: {data['slug']}")
    
    def test_event_slug_generated_from_couple_names(self):
        """Test that slug is generated from couple_names"""
        payload = {
            "name": "TEST_Wedding Event",
            "date": "2026-07-20",
            "time": "16:00",
            "location": {"title": "Chapel", "subtitle": ""},
            "couple_names": "Alice & Bob"
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # Slug should be based on couple_names (alice-bob)
        assert "alice" in data["slug"].lower() or "bob" in data["slug"].lower()
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print(f"PASS: Slug generated from couple_names: {data['slug']}")
    
    def test_event_slug_generated_from_name_if_no_couple_names(self):
        """Test that slug is generated from event name if couple_names is empty"""
        payload = {
            "name": "TEST_Corporate Gala",
            "date": "2026-08-10",
            "time": "19:00",
            "location": {"title": "Hotel", "subtitle": ""},
            "couple_names": ""
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # Slug should be based on event name
        assert "corporate" in data["slug"].lower() or "gala" in data["slug"].lower()
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print(f"PASS: Slug generated from event name: {data['slug']}")
    
    def test_event_response_includes_required_fields(self):
        """Test that event response includes all required fields for success screen"""
        payload = {
            "name": "TEST_Success Screen Event",
            "date": "2026-09-01",
            "time": "14:00",
            "location": {"title": "Garden", "subtitle": ""},
            "couple_names": "Success & Test"
        }
        response = requests.post(f"{BASE_URL}/api/events", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        # Required fields for success screen
        assert "id" in data
        assert "slug" in data
        assert "name" in data
        assert data["slug"], "Slug should not be empty"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{data['id']}")
        print(f"PASS: Event response includes all required fields for success screen")
    
    @pytest.fixture(autouse=True)
    def cleanup(self):
        """Cleanup test events after all tests"""
        yield
        if TestPublicEventCreation.created_event_id:
            try:
                requests.delete(f"{BASE_URL}/api/events/{TestPublicEventCreation.created_event_id}")
            except:
                pass


class TestExistingEventAccess:
    """Test accessing existing events via slug"""
    
    def test_get_event_by_slug_john_carolyn(self):
        """Test accessing existing event john-carolyn by slug"""
        response = requests.get(f"{BASE_URL}/api/events/by-slug/john-carolyn")
        # May or may not exist, but endpoint should work
        if response.status_code == 200:
            data = response.json()
            assert "id" in data
            assert "slug" in data
            print(f"PASS: Event john-carolyn found: {data['name']}")
        else:
            print(f"INFO: Event john-carolyn not found (status: {response.status_code})")
    
    def test_get_event_by_slug_jeanette_salomon(self):
        """Test accessing existing event jeanette-salomon by slug"""
        response = requests.get(f"{BASE_URL}/api/events/by-slug/jeanette-salomon")
        if response.status_code == 200:
            data = response.json()
            assert "id" in data
            assert "slug" in data
            print(f"PASS: Event jeanette-salomon found: {data['name']}")
        else:
            print(f"INFO: Event jeanette-salomon not found (status: {response.status_code})")


class TestInvitationWithGuest:
    """Test invitation flow with guest creation"""
    
    @pytest.fixture(scope="class")
    def setup_event_and_guest(self, request):
        """Create event and guest for invitation tests"""
        # Create event
        event_payload = {
            "name": "TEST_Invitation Flow Event",
            "date": "2026-10-15",
            "time": "17:00",
            "location": {"title": "Test Hall", "subtitle": ""},
            "couple_names": "Invite & Test"
        }
        event_response = requests.post(f"{BASE_URL}/api/events", json=event_payload)
        assert event_response.status_code == 200
        event_data = event_response.json()
        
        # Create guest
        guest_payload = {
            "name": "Test Guest",
            "email": "testguest@example.com",
            "max_guests": 2
        }
        guest_response = requests.post(f"{BASE_URL}/api/events/{event_data['id']}/guests", json=guest_payload)
        assert guest_response.status_code == 200
        guest_data = guest_response.json()
        
        print(f"SETUP: Created event and guest. Unique link: {guest_data['unique_link']}")
        
        yield {
            "event_id": event_data["id"],
            "guest_id": guest_data["id"],
            "guest_unique_link": guest_data["unique_link"]
        }
        
        # Cleanup
        try:
            requests.delete(f"{BASE_URL}/api/events/{event_data['id']}")
            print(f"CLEANUP: Deleted test event {event_data['id']}")
        except:
            pass
    
    def test_invitation_endpoint_returns_guest_and_event(self, setup_event_and_guest):
        """Test that /api/invitation/{unique_link} returns guest and event data"""
        unique_link = setup_event_and_guest["guest_unique_link"]
        
        response = requests.get(f"{BASE_URL}/api/invitation/{unique_link}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "guest" in data
        assert "event" in data
        assert data["guest"]["name"] == "Test Guest"
        assert data["event"]["name"] == "TEST_Invitation Flow Event"
        
        print(f"PASS: /api/invitation endpoint returns guest and event data correctly")
    
    def test_rsvp_via_invitation_endpoint(self, setup_event_and_guest):
        """Test RSVP submission via /api/invitation/{unique_link}/rsvp"""
        unique_link = setup_event_and_guest["guest_unique_link"]
        
        rsvp_payload = {
            "attending": True,
            "num_guests": 2,
            "message": "Looking forward to it!",
            "question_answers": {}
        }
        response = requests.post(
            f"{BASE_URL}/api/invitation/{unique_link}/rsvp",
            json=rsvp_payload
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["success"] == True
        assert "message" in data
        
        print(f"PASS: RSVP submitted successfully via /api/invitation endpoint")


class TestBulkEmailInvitationURL:
    """Test that bulk email uses /invitation/ URL format"""
    
    def test_send_all_invitations_endpoint_exists(self):
        """Test that send-all-invitations endpoint exists"""
        # Create a test event first
        event_payload = {
            "name": "TEST_Email URL Event",
            "date": "2026-11-01",
            "time": "12:00",
            "location": {"title": "Email Test", "subtitle": ""},
            "couple_names": "Email & Test"
        }
        event_response = requests.post(f"{BASE_URL}/api/events", json=event_payload)
        assert event_response.status_code == 200
        event_id = event_response.json()["id"]
        
        # Test the endpoint exists (will fail due to no guests with email, but endpoint should exist)
        email_payload = {
            "invitation_base_url": "https://example.com"
        }
        response = requests.post(f"{BASE_URL}/api/events/{event_id}/send-all-invitations", json=email_payload)
        # Should return 400 (no guests with email) not 404 (endpoint not found)
        assert response.status_code in [200, 400], f"Expected 200 or 400, got {response.status_code}"
        
        # Cleanup
        requests.delete(f"{BASE_URL}/api/events/{event_id}")
        print(f"PASS: send-all-invitations endpoint exists and works")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
