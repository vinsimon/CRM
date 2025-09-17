import requests
import sys
import json
import time
import os
from datetime import datetime

class LocalPhotoStorageTester:
    def __init__(self, base_url="https://payroll-management.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.employee_token = None
        self.employee_id = None
        self.employee_email = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.uploaded_photos = []  # Track uploaded photos for cleanup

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

    def make_request(self, method, endpoint, data=None, files=None, token=None, expected_status=200, form_data=False):
        """Make HTTP request with error handling, supporting both JSON and multipart data"""
        url = f"{self.api_url}/{endpoint}"
        headers = {}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        # Don't set Content-Type for multipart/form requests - requests will set it automatically
        if not files and not form_data:
            headers['Content-Type'] = 'application/json'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                if files or form_data:
                    # Multipart form data request or form data without files
                    response = requests.post(url, data=data, files=files, headers=headers, timeout=10)
                else:
                    # JSON request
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
        self.employee_email = f"photo.test.employee.{timestamp}@company.com"
        employee_data = {
            "email": self.employee_email,
            "password": "password123",
            "full_name": "Photo Test Employee",
            "role": "employee",
            "employee_id": f"PHOTO{timestamp}",
            "branch": "Main Office",
            "position": "Test Engineer",
            "department": "QA"
        }
        
        success, response = self.make_request('POST', 'employees', employee_data, token=self.admin_token)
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

        return True

    def create_test_photo(self, filename="test_photo.jpg"):
        """Create a test photo file in memory"""
        # Create a simple test image (1x1 pixel JPEG)
        test_photo_data = b'\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00H\x00H\x00\x00\xff\xdb\x00C\x00\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t\x08\n\x0c\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f\x14\x1d\x1a\x1f\x1e\x1d\x1a\x1c\x1c $.\' ",#\x1c\x1c(7),01444\x1f\'9=82<.342\xff\xc0\x00\x11\x08\x00\x01\x00\x01\x01\x01\x11\x00\x02\x11\x01\x03\x11\x01\xff\xc4\x00\x14\x00\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x08\xff\xc4\x00\x14\x10\x01\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xda\x00\x0c\x03\x01\x00\x02\x11\x03\x11\x00\x3f\x00\xaa\xff\xd9'
        return test_photo_data

    def test_local_photo_service_availability(self):
        """Test if local photo service is available and directory structure exists"""
        upload_dir = "/app/uploads/photos"
        
        # Check if upload directory exists
        dir_exists = os.path.exists(upload_dir)
        dir_writable = os.access(upload_dir, os.W_OK) if dir_exists else False
        
        if dir_exists and dir_writable:
            message = f"Local photo storage directory available and writable: {upload_dir}"
            success = True
        else:
            message = f"Local photo storage directory issue - Exists: {dir_exists}, Writable: {dir_writable}"
            success = False
        
        return self.log_test("Local Photo Service Availability", success, message)

    def test_attendance_with_photo_upload(self):
        """Test attendance creation with photo upload using local storage"""
        if not self.employee_token:
            return self.log_test("Attendance with Photo Upload", False, "No employee token available")

        # Create test photo
        test_photo_data = self.create_test_photo()
        
        # Prepare multipart form data
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing local photo storage functionality'
        }
        
        files = {
            'photo': ('test_attendance_photo.jpg', test_photo_data, 'image/jpeg')
        }
        
        success, response = self.make_request(
            'POST', 'attendance', data=form_data, files=files, token=self.employee_token
        )
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url and '/uploads/photos/' in photo_url:
                self.uploaded_photos.append(photo_url)
                message = f"Attendance with photo created successfully. Photo URL: {photo_url}"
            else:
                message = f"Attendance created but photo URL missing or incorrect: {photo_url}"
                success = False
        else:
            message = f"Attendance with photo upload failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance with Photo Upload", success, message, response)

    def test_photo_directory_structure(self):
        """Test that photos are organized in YYYY/MM/DD directory structure"""
        upload_dir = "/app/uploads/photos"
        current_date = datetime.now()
        
        # Expected directory structure
        year = current_date.strftime('%Y')
        month = current_date.strftime('%m-%B')
        day = current_date.strftime('%d')
        
        expected_path = os.path.join(upload_dir, year, month, day)
        
        # Check if directory structure was created
        if os.path.exists(expected_path):
            # Check if there are any photo files in the directory
            photo_files = [f for f in os.listdir(expected_path) if f.lower().endswith(('.jpg', '.jpeg', '.png', '.gif'))]
            
            if photo_files:
                message = f"Photo directory structure correct: {expected_path} with {len(photo_files)} photo(s)"
                success = True
            else:
                message = f"Photo directory exists but no photos found: {expected_path}"
                success = False
        else:
            message = f"Expected photo directory not created: {expected_path}"
            success = False
        
        return self.log_test("Photo Directory Structure", success, message)

    def test_photo_url_accessibility(self):
        """Test that photo URLs are accessible via static file serving"""
        if not self.uploaded_photos:
            return self.log_test("Photo URL Accessibility", False, "No uploaded photos to test")

        photo_url = self.uploaded_photos[0]  # Test the first uploaded photo
        full_url = f"{self.base_url}{photo_url}"
        
        try:
            response = requests.get(full_url, timeout=10)
            
            if response.status_code == 200:
                content_type = response.headers.get('content-type', '')
                if 'image' in content_type.lower():
                    message = f"Photo URL accessible and returns image: {full_url} (Content-Type: {content_type})"
                    success = True
                else:
                    message = f"Photo URL accessible but wrong content type: {content_type}"
                    success = False
            else:
                message = f"Photo URL not accessible: {full_url} (Status: {response.status_code})"
                success = False
                
        except requests.exceptions.RequestException as e:
            message = f"Failed to access photo URL: {str(e)}"
            success = False
        
        return self.log_test("Photo URL Accessibility", success, message)

    def test_attendance_without_photo_fallback(self):
        """Test graceful fallback when no photo is provided"""
        if not self.employee_token:
            return self.log_test("Attendance without Photo Fallback", False, "No employee token available")

        # Create attendance without photo using form data (no files parameter)
        form_data = {
            'type': 'time_out',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing fallback without photo'
        }
        
        success, response = self.make_request(
            'POST', 'attendance', data=form_data, token=self.employee_token, form_data=True
        )
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url is None:
                message = f"Attendance without photo created successfully. Photo URL correctly null."
            else:
                message = f"Attendance created but photo_url should be null: {photo_url}"
                success = False
        else:
            message = f"Attendance without photo failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance without Photo Fallback", success, message, response)

    def test_photo_upload_with_invalid_file(self):
        """Test photo upload with invalid file data"""
        if not self.employee_token:
            return self.log_test("Photo Upload with Invalid File", False, "No employee token available")

        # Create invalid file data
        invalid_data = b"This is not an image file"
        
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing with invalid photo file'
        }
        
        files = {
            'photo': ('invalid_file.txt', invalid_data, 'text/plain')
        }
        
        success, response = self.make_request(
            'POST', 'attendance', data=form_data, files=files, token=self.employee_token
        )
        
        if success:
            # Should still create attendance record even with invalid photo
            photo_url = response.get('photo_url')
            message = f"Attendance created with invalid photo file. Photo URL: {photo_url} (graceful fallback working)"
        else:
            message = f"Attendance with invalid photo failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Photo Upload with Invalid File", success, message, response)

    def test_multiple_photo_uploads_same_day(self):
        """Test multiple photo uploads on the same day to verify unique filenames"""
        if not self.employee_token:
            return self.log_test("Multiple Photo Uploads Same Day", False, "No employee token available")

        uploaded_urls = []
        
        for i in range(3):
            test_photo_data = self.create_test_photo()
            
            form_data = {
                'type': 'time_in' if i % 2 == 0 else 'time_out',
                'location': json.dumps({
                    "latitude": 14.5995 + (i * 0.001),
                    "longitude": 120.9842 + (i * 0.001),
                    "address": f"Manila, Philippines - Location {i+1}"
                }),
                'comment': f'Testing multiple uploads - Photo {i+1}'
            }
            
            files = {
                'photo': (f'test_photo_{i+1}.jpg', test_photo_data, 'image/jpeg')
            }
            
            success, response = self.make_request(
                'POST', 'attendance', data=form_data, files=files, token=self.employee_token
            )
            
            if success:
                photo_url = response.get('photo_url')
                if photo_url:
                    uploaded_urls.append(photo_url)
                    self.uploaded_photos.append(photo_url)
        
        # Check if all URLs are unique
        unique_urls = set(uploaded_urls)
        
        if len(uploaded_urls) == 3 and len(unique_urls) == 3:
            message = f"Multiple photo uploads successful with unique URLs: {len(unique_urls)} unique URLs generated"
            success = True
        else:
            message = f"Multiple photo uploads issue - Uploaded: {len(uploaded_urls)}, Unique: {len(unique_urls)}"
            success = False
        
        return self.log_test("Multiple Photo Uploads Same Day", success, message)

    def test_photo_statistics(self):
        """Test photo statistics functionality"""
        # This would require access to the local_photo_service directly
        # For now, we'll test indirectly by checking if photos exist in the directory
        upload_dir = "/app/uploads/photos"
        total_photos = 0
        
        for root, dirs, files in os.walk(upload_dir):
            for file in files:
                if file.lower().endswith(('.jpg', '.jpeg', '.png', '.gif')):
                    total_photos += 1
        
        if total_photos > 0:
            message = f"Photo statistics: Found {total_photos} photos in local storage"
            success = True
        else:
            message = f"Photo statistics: No photos found in local storage directory"
            success = False
        
        return self.log_test("Photo Statistics", success, message)

    def test_attendance_records_include_photo_urls(self):
        """Test that attendance records include correct photo_url fields"""
        if not self.employee_token:
            return self.log_test("Attendance Records Include Photo URLs", False, "No employee token available")

        success, response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        if success:
            records_with_photos = [r for r in response if r.get('photo_url') is not None]
            records_without_photos = [r for r in response if r.get('photo_url') is None]
            
            # Check if photo URLs point to local storage
            local_storage_urls = [r for r in records_with_photos if '/uploads/photos/' in r.get('photo_url', '')]
            
            message = f"Attendance records: {len(records_with_photos)} with photos, {len(records_without_photos)} without photos, {len(local_storage_urls)} with local storage URLs"
            
            if len(local_storage_urls) > 0:
                success = True
            else:
                success = False
                message += " - No local storage URLs found"
        else:
            message = f"Failed to get attendance records: {response.get('detail', 'Unknown error')}"
            success = False
        
        return self.log_test("Attendance Records Include Photo URLs", success, message, response)

    def test_static_file_serving_endpoint(self):
        """Test that backend serves photos correctly via /uploads/ endpoint"""
        if not self.uploaded_photos:
            return self.log_test("Static File Serving Endpoint", False, "No uploaded photos to test")

        # Test the static file serving
        photo_url = self.uploaded_photos[0]
        full_url = f"{self.base_url}{photo_url}"
        
        try:
            response = requests.get(full_url, timeout=10)
            
            if response.status_code == 200:
                content_length = len(response.content)
                content_type = response.headers.get('content-type', '')
                
                if content_length > 0 and 'image' in content_type.lower():
                    message = f"Static file serving working: {content_length} bytes, Content-Type: {content_type}"
                    success = True
                else:
                    message = f"Static file serving issue: {content_length} bytes, Content-Type: {content_type}"
                    success = False
            else:
                message = f"Static file serving failed: HTTP {response.status_code}"
                success = False
                
        except requests.exceptions.RequestException as e:
            message = f"Static file serving error: {str(e)}"
            success = False
        
        return self.log_test("Static File Serving Endpoint", success, message)

    def test_existing_functionality_still_works(self):
        """Test that all existing functionality still works with local storage"""
        if not self.admin_token:
            return self.log_test("Existing Functionality Still Works", False, "No admin token available")

        # Test key existing endpoints
        endpoints_to_test = [
            ('GET', 'dashboard/stats', 'Dashboard Stats'),
            ('GET', 'employees', 'Employees List'),
            ('GET', 'attendance', 'Attendance Records'),
            ('GET', 'schedules', 'Branch Schedules')
        ]
        
        results = []
        messages = []
        
        for method, endpoint, description in endpoints_to_test:
            success, response = self.make_request(method, endpoint, token=self.admin_token)
            results.append(success)
            
            if success:
                messages.append(f"{description}: ✓")
            else:
                messages.append(f"{description}: Failed")
        
        all_success = all(results)
        passed_count = sum(results)
        
        message = f"Existing functionality: {passed_count}/{len(endpoints_to_test)} endpoints working - {', '.join(messages)}"
        
        return self.log_test("Existing Functionality Still Works", all_success, message)

    def run_local_photo_storage_tests(self):
        """Run all local photo storage tests"""
        print("📸 Starting Local Photo Storage Tests")
        print("=" * 70)
        
        # Setup test environment
        if not self.setup_test_environment():
            print("❌ Failed to setup test environment")
            return False
        
        print("\n🏗️  Phase 1: Local Storage Infrastructure Tests")
        print("-" * 50)
        self.test_local_photo_service_availability()
        
        print("\n📤 Phase 2: Photo Upload and Storage Tests")
        print("-" * 50)
        self.test_attendance_with_photo_upload()
        self.test_photo_directory_structure()
        self.test_multiple_photo_uploads_same_day()
        
        print("\n🌐 Phase 3: Static File Serving and URL Access Tests")
        print("-" * 50)
        self.test_photo_url_accessibility()
        self.test_static_file_serving_endpoint()
        
        print("\n🔄 Phase 4: Integration and Fallback Tests")
        print("-" * 50)
        self.test_attendance_without_photo_fallback()
        self.test_photo_upload_with_invalid_file()
        self.test_attendance_records_include_photo_urls()
        self.test_existing_functionality_still_works()
        
        print("\n📊 Phase 5: Statistics and Verification Tests")
        print("-" * 50)
        self.test_photo_statistics()
        
        print("=" * 70)
        print(f"🏁 Local Photo Storage Tests Complete: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("✅ All local photo storage tests PASSED!")
        else:
            print(f"❌ {self.tests_run - self.tests_passed} local photo storage tests FAILED!")
            
        return self.tests_passed == self.tests_run

if __name__ == "__main__":
    print("🚀 Starting Local Photo Storage Testing")
    print("=" * 80)
    
    # Run Local Photo Storage Tests (Primary Focus)
    photo_tester = LocalPhotoStorageTester()
    photo_success = photo_tester.run_local_photo_storage_tests()
    
    print("\n" + "=" * 80)
    print("🏁 LOCAL PHOTO STORAGE TESTING COMPLETE")
    print("=" * 80)
    
    total_tests = photo_tester.tests_run
    total_passed = photo_tester.tests_passed
    
    print(f"📊 FINAL RESULTS: {total_passed}/{total_tests} tests passed")
    
    if photo_success:
        print("✅ ALL LOCAL PHOTO STORAGE TESTS PASSED!")
        sys.exit(0)
    else:
        print("❌ SOME LOCAL PHOTO STORAGE TESTS FAILED!")
        sys.exit(1)