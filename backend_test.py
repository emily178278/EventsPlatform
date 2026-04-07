import requests
import sys
import json
from datetime import datetime, timezone
import io
import csv

class WeddingEventAPITester:
    def __init__(self, base_url="https://invitation-dashboard.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.event_id = None
        self.guest_id = None
        self.unique_link = None
        self.event_password = "test123"

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if not endpoint.startswith('http') else endpoint
        if headers is None:
            headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    print(f"   Response: {response.json()}")
                except:
                    print(f"   Response: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        success, response = self.run_test(
            "Root API Endpoint",
            "GET",
            "",
            200
        )
        return success

    def test_create_event(self):
        """Test creating a new event"""
        event_data = {
            "name": "Boda de Prueba",
            "date": "2025-06-15",
            "time": "18:00",
            "location": {
                "title": "Hacienda San Miguel",
                "subtitle": "Av. Principal #123, Ciudad, Estado"
            },
            "password": self.event_password,
            "couple_names": "María & Juan",
            "congratulations_message": "¡Gracias por confirmar tu asistencia! Los esperamos con mucha ilusión.",
            "decline_message": "Lamentamos que no puedas acompañarnos. ¡Te enviamos un abrazo y nuestros mejores deseos!",
            "registry": [
                {
                    "name": "Liverpool",
                    "url": "https://liverpool.com.mx",
                    "description": "Mesa de regalos principal"
                }
            ]
        }
        
        success, response = self.run_test(
            "Create Event",
            "POST",
            "events",
            200,
            data=event_data
        )
        
        if success and 'id' in response:
            self.event_id = response['id']
            print(f"   Event ID: {self.event_id}")
            return True
        return False

    def test_get_events(self):
        """Test getting all events"""
        success, response = self.run_test(
            "Get All Events",
            "GET",
            "events",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} events")
            return True
        return False

    def test_get_event_by_id(self):
        """Test getting specific event"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        success, response = self.run_test(
            "Get Event by ID",
            "GET",
            f"events/{self.event_id}",
            200
        )
        
        if success and response.get('name') == "Boda de Prueba":
            print(f"   Event name: {response.get('name')}")
            return True
        return False

    def test_verify_password(self):
        """Test event password verification"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        # Test correct password
        success, response = self.run_test(
            "Verify Correct Password",
            "POST",
            f"events/{self.event_id}/verify-password",
            200,
            data={"password": self.event_password}
        )
        
        if success and response.get('valid') == True:
            print("   Password verification successful")
            
            # Test incorrect password
            success2, response2 = self.run_test(
                "Verify Incorrect Password",
                "POST",
                f"events/{self.event_id}/verify-password",
                200,
                data={"password": "wrong_password"}
            )
            
            if success2 and response2.get('valid') == False:
                print("   Incorrect password properly rejected")
                return True
        return False

    def test_create_guest(self):
        """Test creating a guest"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        guest_data = {
            "name": "Ana García",
            "email": "ana@example.com",
            "notes": "Vegetariana",
            "max_guests": 2
        }
        
        success, response = self.run_test(
            "Create Guest",
            "POST",
            f"events/{self.event_id}/guests",
            200,
            data=guest_data
        )
        
        if success and 'id' in response and 'unique_link' in response:
            self.guest_id = response['id']
            self.unique_link = response['unique_link']
            print(f"   Guest ID: {self.guest_id}")
            print(f"   Unique Link: {self.unique_link}")
            return True
        return False

    def test_get_guests(self):
        """Test getting all guests for an event"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        success, response = self.run_test(
            "Get All Guests",
            "GET",
            f"events/{self.event_id}/guests",
            200
        )
        
        if success and isinstance(response, list):
            print(f"   Found {len(response)} guests")
            return True
        return False

    def test_update_guest(self):
        """Test updating a guest"""
        if not self.event_id or not self.guest_id:
            print("❌ No event ID or guest ID available")
            return False
            
        update_data = {
            "name": "Ana García López",
            "notes": "Vegetariana - Mesa cerca de la música"
        }
        
        success, response = self.run_test(
            "Update Guest",
            "PUT",
            f"events/{self.event_id}/guests/{self.guest_id}",
            200,
            data=update_data
        )
        
        if success and response.get('name') == "Ana García López":
            print(f"   Updated name: {response.get('name')}")
            return True
        return False

    def test_get_invitation(self):
        """Test getting invitation by unique link"""
        if not self.unique_link:
            print("❌ No unique link available")
            return False
            
        success, response = self.run_test(
            "Get Invitation",
            "GET",
            f"invitation/{self.unique_link}",
            200
        )
        
        if success and 'guest' in response and 'event' in response:
            print(f"   Guest: {response['guest'].get('name')}")
            print(f"   Event: {response['event'].get('name')}")
            return True
        return False

    def test_submit_rsvp_confirm(self):
        """Test submitting RSVP confirmation"""
        if not self.unique_link:
            print("❌ No unique link available")
            return False
            
        rsvp_data = {
            "attending": True,
            "num_guests": 2,
            "message": "¡Estamos muy emocionados de acompañarlos!"
        }
        
        success, response = self.run_test(
            "Submit RSVP - Confirm",
            "POST",
            f"invitation/{self.unique_link}/rsvp",
            200,
            data=rsvp_data
        )
        
        if success and response.get('success') == True:
            print(f"   Message: {response.get('message')}")
            return True
        return False

    def test_submit_rsvp_change(self):
        """Test changing RSVP response"""
        if not self.unique_link:
            print("❌ No unique link available")
            return False
            
        rsvp_data = {
            "attending": False,
            "num_guests": 0,
            "message": "Lamentablemente no podremos asistir"
        }
        
        success, response = self.run_test(
            "Submit RSVP - Change to Decline",
            "POST",
            f"invitation/{self.unique_link}/rsvp",
            200,
            data=rsvp_data
        )
        
        if success and response.get('success') == True:
            print(f"   Message: {response.get('message')}")
            return True
        return False

    def test_get_stats(self):
        """Test getting event statistics"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        success, response = self.run_test(
            "Get Event Stats",
            "GET",
            f"events/{self.event_id}/stats",
            200
        )
        
        if success and 'total_invitations' in response:
            print(f"   Total invitations: {response.get('total_invitations')}")
            print(f"   Confirmed: {response.get('confirmed')}")
            print(f"   Declined: {response.get('declined')}")
            print(f"   Pending: {response.get('pending')}")
            return True
        return False

    def test_export_csv(self):
        """Test exporting guests to CSV"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        try:
            url = f"{self.base_url}/events/{self.event_id}/export-csv"
            response = requests.get(url)
            
            self.tests_run += 1
            print(f"\n🔍 Testing Export CSV...")
            
            if response.status_code == 200:
                # Check if it's CSV content
                content = response.text
                if 'Nombre' in content and 'Email' in content:
                    self.tests_passed += 1
                    print("✅ Passed - CSV export successful")
                    print(f"   CSV content preview: {content[:100]}...")
                    return True
                else:
                    print("❌ Failed - Invalid CSV content")
                    return False
            else:
                print(f"❌ Failed - Status: {response.status_code}")
                return False
                
        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False

    def test_import_csv(self):
        """Test importing guests from CSV"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        # Create sample CSV content
        csv_content = """Nombre,Email,Notas,Max Invitados
Carlos Mendez,carlos@example.com,Sin restricciones,3
Sofia Rodriguez,sofia@example.com,Vegana,1"""
        
        success, response = self.run_test(
            "Import CSV",
            "POST",
            f"events/{self.event_id}/import-csv",
            200,
            data={"csv_content": csv_content}
        )
        
        if success and 'importaron' in response.get('message', ''):
            print(f"   Import result: {response.get('message')}")
            return True
        return False

    def test_update_event(self):
        """Test updating an event"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        update_data = {
            "name": "Boda de Prueba - Actualizada",
            "location": {
                "title": "Nuevo Venue",
                "subtitle": "Nueva dirección"
            }
        }
        
        success, response = self.run_test(
            "Update Event",
            "PUT",
            f"events/{self.event_id}",
            200,
            data=update_data
        )
        
        if success and response.get('name') == "Boda de Prueba - Actualizada":
            print(f"   Updated name: {response.get('name')}")
            return True
        return False

    def test_delete_guest(self):
        """Test deleting a guest"""
        if not self.event_id or not self.guest_id:
            print("❌ No event ID or guest ID available")
            return False
            
        success, response = self.run_test(
            "Delete Guest",
            "DELETE",
            f"events/{self.event_id}/guests/{self.guest_id}",
            200
        )
        
        if success and 'eliminado' in response.get('message', ''):
            print(f"   Delete result: {response.get('message')}")
            return True
        return False

    def test_delete_event(self):
        """Test deleting an event"""
        if not self.event_id:
            print("❌ No event ID available")
            return False
            
        success, response = self.run_test(
            "Delete Event",
            "DELETE",
            f"events/{self.event_id}",
            200
        )
        
        if success and 'eliminado' in response.get('message', ''):
            print(f"   Delete result: {response.get('message')}")
            return True
        return False

def main():
    print("🚀 Starting Wedding Event API Tests...")
    print("=" * 50)
    
    tester = WeddingEventAPITester()
    
    # Test sequence following the feature requirements
    tests = [
        tester.test_root_endpoint,
        tester.test_create_event,
        tester.test_get_events,
        tester.test_get_event_by_id,
        tester.test_verify_password,
        tester.test_create_guest,
        tester.test_get_guests,
        tester.test_update_guest,
        tester.test_get_invitation,
        tester.test_submit_rsvp_confirm,
        tester.test_submit_rsvp_change,
        tester.test_get_stats,
        tester.test_export_csv,
        tester.test_import_csv,
        tester.test_update_event,
        tester.test_delete_guest,
        tester.test_delete_event
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())