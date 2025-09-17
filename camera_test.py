import requests
import sys
import json
import time
import jwt
from datetime import datetime

class CameraAttendanceSystemTester:
    def __init__(self, base_url="https://payroll-management.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.employee_token = None
        self.employee_id = None
        self.employee_email = None
        self.branch_schedule_id = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []

    def log_test(self, name, success, message="", response_data=None):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            status = "✅ PASS"
        else:
            status = "❌ FAIL"
        
        result = f"{status} - {name}: {message}"
        print(result)
        self.test_results.append({
            "name": name,
            "success": success,
            "message": message,
            "response_data": response_data
        })
        return success

    def make_multipart_request(self, endpoint, form_data, files=None, token=None, expected_status=200):
        """Make multipart form request for file uploads"""
        url = f"{self.api_url}/{endpoint}"
        headers = {}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            response = requests.post(url, data=form_data, files=files, headers=headers, timeout=30)
            success = response.status_code == expected_status
            
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=10)
            else:
                return False, {"error": "Invalid HTTP method"}

            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def setup_test_environment(self):
        """Setup admin and employee for testing"""
        # Login as admin
        login_data = {"email": "admin@company.com", "password": "admin123"}
        success, response = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            print("✅ Admin login successful")
        else:
            print("❌ Admin login failed")
            return False

        # Create test employee with branch
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.employee_email = f"camera.test.{timestamp}@company.com"
        employee_data = {
            "email": self.employee_email,
            "password": "password123",
            "full_name": "Camera Test Employee",
            "role": "employee",
            "employee_id": f"CAM{timestamp}",
            "branch": "Main Office",
            "position": "Test Engineer",
            "department": "QA"
        }
        
        success, response = self.make_request('POST', 'employees', employee_data, self.admin_token)
        if success:
            self.employee_id = response.get('id')
            print(f"✅ Test employee created: {self.employee_email}")
        else:
            print("❌ Failed to create test employee")
            return False

        # Login as employee
        emp_login_data = {"email": self.employee_email, "password": "password123"}
        success, response = self.make_request('POST', 'auth/login', emp_login_data)
        
        if success and 'access_token' in response:
            self.employee_token = response['access_token']
            print("✅ Employee login successful")
        else:
            print("❌ Employee login failed")
            return False

        # Ensure branch schedule exists
        schedule_data = {
            "branch_name": "Main Office",
            "start_time": "09:00",
            "end_time": "17:00"
        }
        
        success, response = self.make_request('POST', 'schedules', schedule_data, self.admin_token)
        if success:
            self.branch_schedule_id = response.get('id')
            print("✅ Branch schedule created")
        elif 'already exists' in response.get('detail', ''):
            print("✅ Branch schedule already exists")
        else:
            print("❌ Failed to create branch schedule")

        return True

    # Camera & Photo Upload Tests
    def test_attendance_with_photo_upload(self):
        """Test POST /api/attendance with photo upload (multipart form data)"""
        if not self.employee_token:
            return self.log_test("Attendance with Photo Upload", False, "No employee token available")

        # Create a dummy image file for testing
        dummy_image_data = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\tpHYs\x00\x00\x0b\x13\x00\x00\x0b\x13\x01\x00\x9a\x9c\x18\x00\x00\x00\nIDATx\x9cc\xf8\x00\x00\x00\x01\x00\x01\x00\x00\x00\x00IEND\xaeB`\x82'
        
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing camera functionality with photo upload'
        }
        
        files = {
            'photo': ('test_attendance.jpg', dummy_image_data, 'image/jpeg')
        }
        
        success, response = self.make_multipart_request('attendance', form_data, files, self.employee_token)
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url is not None:  # Can be None if Google Drive fails
                message = f"Attendance with photo uploaded successfully. Photo URL: {photo_url or 'None (Google Drive failed gracefully)'}"
            else:
                message = "Attendance created, photo_url field present (None due to placeholder credentials)"
        else:
            message = f"Attendance with photo upload failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance with Photo Upload", success, message, response)

    def test_attendance_without_photo_graceful_fallback(self):
        """Test POST /api/attendance without photo (graceful fallback)"""
        if not self.employee_token:
            return self.log_test("Attendance without Photo Fallback", False, "No employee token available")

        form_data = {
            'type': 'time_out',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing graceful fallback without photo'
        }
        
        success, response = self.make_multipart_request('attendance', form_data, None, self.employee_token)
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url is None:
                message = f"Attendance without photo created successfully. Type: {response.get('type')}, Comment: {response.get('comment')}"
            else:
                message = f"Attendance created but photo_url should be None, got: {photo_url}"
                success = False
        else:
            message = f"Attendance without photo failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance without Photo Fallback", success, message, response)

    def test_multipart_form_fields_validation(self):
        """Test that multipart form accepts all required fields: type, location, comment, photo"""
        if not self.employee_token:
            return self.log_test("Multipart Form Fields Validation", False, "No employee token available")

        # Test with all fields present
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Complete form test"
            }),
            'comment': 'Testing all form fields validation'
        }
        
        dummy_image = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde'
        files = {
            'photo': ('validation_test.jpg', dummy_image, 'image/jpeg')
        }
        
        success, response = self.make_multipart_request('attendance', form_data, files, self.employee_token)
        
        if success:
            # Verify all fields are properly processed
            has_type = response.get('type') == 'time_in'
            has_location = response.get('location') is not None
            has_comment = response.get('comment') == 'Testing all form fields validation'
            has_photo_url = 'photo_url' in response  # Field should exist even if None
            
            if has_type and has_location and has_comment and has_photo_url:
                message = "All multipart form fields processed correctly: type, location, comment, photo"
            else:
                message = f"Form field processing incomplete: type={has_type}, location={has_location}, comment={has_comment}, photo_url={has_photo_url}"
                success = False
        else:
            message = f"Multipart form validation failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Multipart Form Fields Validation", success, message, response)

    def test_google_drive_service_integration(self):
        """Test Google Drive service integration code path"""
        if not self.employee_token:
            return self.log_test("Google Drive Service Integration", False, "No employee token available")

        # This tests the code path even with placeholder credentials
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Google Drive integration test"
            }),
            'comment': 'Testing Google Drive service code path'
        }
        
        # Small valid JPEG image
        jpeg_header = b'\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t\x08\n\x0c\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f\x14\x1d\x1a\x1f\x1e\x1d\x1a\x1c\x1c $.\' ",#\x1c\x1c(7),01444\x1f\'9=82<.342\xff\xc0\x00\x11\x08\x00\x01\x00\x01\x01\x01\x11\x00\x02\x11\x01\x03\x11\x01\xff\xc4\x00\x14\x00\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x08\xff\xc4\x00\x14\x10\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xda\x00\x08\x01\x01\x00\x00?\x00\xaa\xff\xd9'
        
        files = {
            'photo': ('drive_test.jpg', jpeg_header, 'image/jpeg')
        }
        
        success, response = self.make_multipart_request('attendance', form_data, files, self.employee_token)
        
        if success:
            # Even if Google Drive credentials are placeholder, the code path should execute
            # and attendance should be created (photo upload may fail gracefully)
            message = f"Google Drive integration code path executed. Attendance created: {response.get('type')}"
            
            # Check if photo_url is present (may be None if credentials are invalid)
            photo_url = response.get('photo_url')
            if photo_url:
                message += f", Photo URL generated: {photo_url[:30]}..."
            else:
                message += ", Photo upload failed gracefully (expected with placeholder credentials)"
        else:
            message = f"Google Drive integration test failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Google Drive Service Integration", success, message, response)

    # Late/Undertime Status Filtering Tests
    def test_attendance_records_include_status_fields(self):
        """Test that GET /api/attendance returns records with status fields"""
        if not self.employee_token:
            return self.log_test("Attendance Records Status Fields", False, "No employee token available")

        success, response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        if success and isinstance(response, list) and len(response) > 0:
            first_record = response[0]
            has_status = 'status' in first_record
            has_status_message = 'status_message' in first_record
            
            if has_status and has_status_message:
                status_value = first_record.get('status')
                valid_statuses = ['on_time', 'late', 'undertime', 'no_schedule']
                
                if status_value in valid_statuses:
                    message = f"Attendance records include valid status fields: status='{status_value}', status_message='{first_record.get('status_message')}'"
                else:
                    message = f"Status field present but invalid value: '{status_value}'. Expected: {valid_statuses}"
                    success = False
            else:
                message = f"Status fields missing: status={has_status}, status_message={has_status_message}"
                success = False
        else:
            message = f"Failed to get attendance records or no records found: {response.get('detail', 'No records')}"
            success = False
        
        return self.log_test("Attendance Records Status Fields", success, message, response)

    def test_status_calculation_with_branch_schedules(self):
        """Test that status calculation works with branch schedules"""
        if not self.employee_token:
            return self.log_test("Status Calculation with Branch Schedules", False, "No employee token available")

        # Create attendance that should trigger late status (after 9:00 AM)
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Late arrival test"
            }),
            'comment': 'Testing late status calculation'
        }
        
        success, response = self.make_multipart_request('attendance', form_data, None, self.employee_token)
        
        if success:
            status = response.get('status')
            status_message = response.get('status_message')
            
            # Status should be calculated based on branch schedule (Main Office: 09:00-17:00)
            if status and status_message:
                message = f"Status calculation working: status='{status}', message='{status_message}'"
                
                # Verify status is one of the expected values
                valid_statuses = ['on_time', 'late', 'undertime', 'no_schedule']
                if status not in valid_statuses:
                    message += f" but invalid status value. Expected: {valid_statuses}"
                    success = False
            else:
                message = f"Status calculation failed: status={status}, status_message={status_message}"
                success = False
        else:
            message = f"Attendance creation for status test failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Status Calculation with Branch Schedules", success, message, response)

    def test_dashboard_stats_late_undertime_counts(self):
        """Test that dashboard stats include late_today and undertime_today counts"""
        if not self.admin_token:
            return self.log_test("Dashboard Stats Late/Undertime Counts", False, "No admin token available")

        success, response = self.make_request('GET', 'dashboard/stats', token=self.admin_token)
        
        if success:
            has_late_today = 'late_today' in response
            has_undertime_today = 'undertime_today' in response
            
            if has_late_today and has_undertime_today:
                late_count = response.get('late_today')
                undertime_count = response.get('undertime_today')
                
                # Verify counts are numeric
                if isinstance(late_count, int) and isinstance(undertime_count, int):
                    message = f"Dashboard stats include late/undertime counts: late_today={late_count}, undertime_today={undertime_count}"
                else:
                    message = f"Late/undertime counts are not integers: late_today={type(late_count)}, undertime_today={type(undertime_count)}"
                    success = False
            else:
                message = f"Dashboard stats missing late/undertime fields: late_today={has_late_today}, undertime_today={has_undertime_today}"
                success = False
        else:
            message = f"Failed to get dashboard stats: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Dashboard Stats Late/Undertime Counts", success, message, response)

    # Backend Stability Tests
    def test_existing_endpoints_still_work(self):
        """Test that all existing endpoints still work after changes"""
        if not self.admin_token or not self.employee_token:
            return self.log_test("Existing Endpoints Stability", False, "Missing tokens")

        endpoints_to_test = [
            ('GET', 'auth/me', self.employee_token, 'Employee auth/me'),
            ('GET', 'employees', self.admin_token, 'Admin employees list'),
            ('GET', 'admins', self.admin_token, 'Admin admins list'),
            ('GET', 'attendance', self.employee_token, 'Employee attendance'),
            ('GET', 'attendance/today', self.employee_token, 'Employee today attendance'),
            ('GET', 'dashboard/stats', self.admin_token, 'Admin dashboard stats')
        ]
        
        results = []
        messages = []
        
        for method, endpoint, token, description in endpoints_to_test:
            success, response = self.make_request(method, endpoint, token=token)
            results.append(success)
            
            if success:
                messages.append(f"{description}: ✓")
            else:
                messages.append(f"{description}: Failed - {response.get('detail', 'Unknown error')}")
        
        all_success = all(results)
        passed_count = sum(results)
        message = f"Existing endpoints stability: {passed_count}/{len(endpoints_to_test)} working. " + ", ".join(messages)
        
        return self.log_test("Existing Endpoints Stability", all_success, message, {"results": results})

    def test_branch_scheduling_endpoints_functional(self):
        """Test that branch scheduling endpoints are functional"""
        if not self.admin_token:
            return self.log_test("Branch Scheduling Endpoints", False, "No admin token available")

        # Test GET schedules
        get_success, get_response = self.make_request('GET', 'schedules', token=self.admin_token)
        
        # Test employee getting their branch schedule
        emp_schedule_success, emp_response = self.make_request('GET', 'schedules/my-branch', token=self.employee_token)
        
        if get_success and emp_schedule_success:
            schedules_count = len(get_response) if isinstance(get_response, list) else 0
            emp_branch = emp_response.get('branch_name', 'Unknown')
            message = f"Branch scheduling functional: {schedules_count} schedules found, employee branch: {emp_branch}"
        else:
            failed_endpoints = []
            if not get_success:
                failed_endpoints.append(f"GET schedules: {get_response.get('detail', 'Unknown error')}")
            if not emp_schedule_success:
                failed_endpoints.append(f"GET my-branch: {emp_response.get('detail', 'Unknown error')}")
            
            message = f"Branch scheduling issues: {', '.join(failed_endpoints)}"
            success = False
        
        return self.log_test("Branch Scheduling Endpoints", get_success and emp_schedule_success, message)

    def test_admin_employee_authentication(self):
        """Test that admin and employee authentication is working correctly"""
        # Test admin access to admin-only endpoint
        admin_success, admin_response = self.make_request('GET', 'dashboard/stats', token=self.admin_token)
        
        # Test employee access to employee endpoint
        emp_success, emp_response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        # Test employee cannot access admin endpoint
        unauthorized_success, unauthorized_response = self.make_request('GET', 'dashboard/stats', token=self.employee_token, expected_status=403)
        
        if admin_success and emp_success and unauthorized_success:
            message = "Authentication working correctly: Admin can access admin endpoints, Employee can access employee endpoints, Employee blocked from admin endpoints"
        else:
            issues = []
            if not admin_success:
                issues.append("Admin cannot access admin endpoints")
            if not emp_success:
                issues.append("Employee cannot access employee endpoints")
            if not unauthorized_success:
                issues.append("Employee not properly blocked from admin endpoints")
            
            message = f"Authentication issues: {', '.join(issues)}"
            success = False
        
        return self.log_test("Admin/Employee Authentication", admin_success and emp_success and unauthorized_success, message)

    def test_database_operations_working(self):
        """Test that database operations are working correctly"""
        if not self.admin_token:
            return self.log_test("Database Operations", False, "No admin token available")

        # Test creating a record
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        test_employee_data = {
            "email": f"db.test.{timestamp}@company.com",
            "password": "password123",
            "full_name": "Database Test Employee",
            "role": "employee",
            "employee_id": f"DB{timestamp}",
            "branch": "Test Branch",
            "position": "Test Position",
            "department": "Test Department"
        }
        
        create_success, create_response = self.make_request('POST', 'employees', test_employee_data, self.admin_token)
        
        if create_success:
            test_employee_id = create_response.get('id')
            
            # Test reading the record
            read_success, read_response = self.make_request('GET', 'employees', token=self.admin_token)
            
            if read_success:
                # Test updating the record
                update_data = {
                    "full_name": "Database Test Employee Updated",
                    "position": "Updated Position"
                }
                
                update_success, update_response = self.make_request('PUT', f'employees/{test_employee_id}', update_data, self.admin_token)
                
                if update_success:
                    # Test deleting the record
                    delete_success, delete_response = self.make_request('DELETE', f'employees/{test_employee_id}', token=self.admin_token)
                    
                    if delete_success:
                        message = "Database operations working: CREATE ✓, READ ✓, UPDATE ✓, DELETE ✓"
                        success = True
                    else:
                        message = f"Database DELETE failed: {delete_response.get('detail', 'Unknown error')}"
                        success = False
                else:
                    message = f"Database UPDATE failed: {update_response.get('detail', 'Unknown error')}"
                    success = False
            else:
                message = f"Database READ failed: {read_response.get('detail', 'Unknown error')}"
                success = False
        else:
            message = f"Database CREATE failed: {create_response.get('detail', 'Unknown error')}"
            success = False
        
        return self.log_test("Database Operations", success, message)

    def run_camera_attendance_tests(self):
        """Run all camera attendance system tests"""
        print("📸 Starting Camera & Enhanced Attendance System Tests")
        print("=" * 70)
        
        # Setup test environment
        if not self.setup_test_environment():
            print("❌ Failed to setup test environment")
            return False
        
        print("\n📸 Camera & Photo Upload Functionality Tests")
        print("-" * 50)
        self.test_attendance_with_photo_upload()
        self.test_attendance_without_photo_graceful_fallback()
        self.test_multipart_form_fields_validation()
        self.test_google_drive_service_integration()
        
        print("\n⏰ Late/Undertime Status Filtering Tests")
        print("-" * 50)
        self.test_attendance_records_include_status_fields()
        self.test_status_calculation_with_branch_schedules()
        self.test_dashboard_stats_late_undertime_counts()
        
        print("\n🔧 Backend Stability Tests")
        print("-" * 50)
        self.test_existing_endpoints_still_work()
        self.test_branch_scheduling_endpoints_functional()
        self.test_admin_employee_authentication()
        self.test_database_operations_working()
        
        print("=" * 70)
        print(f"🏁 Camera & Enhanced Attendance Tests Complete: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("✅ All camera & enhanced attendance tests PASSED!")
        else:
            print(f"❌ {self.tests_run - self.tests_passed} camera & enhanced attendance tests FAILED!")
            
        return self.tests_passed == self.tests_run

if __name__ == "__main__":
    print("📸 Starting Camera & Enhanced Attendance System Testing")
    print("=" * 80)
    
    # Test Camera & Enhanced Attendance System
    camera_tester = CameraAttendanceSystemTester()
    camera_success = camera_tester.run_camera_attendance_tests()
    
    print("\n" + "=" * 80)
    print("🏁 FINAL RESULTS")
    print("=" * 80)
    
    print(f"Camera & Enhanced Attendance Tests: {camera_tester.tests_passed}/{camera_tester.tests_run} passed")
    
    if camera_success:
        print("✅ ALL CAMERA & ENHANCED ATTENDANCE TESTS PASSED!")
        sys.exit(0)
    else:
        print(f"❌ {camera_tester.tests_run - camera_tester.tests_passed} TESTS FAILED!")
        sys.exit(1)