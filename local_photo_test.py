import requests
import sys
import json
import time
import jwt
from datetime import datetime

class LocalPhotoStorageTester:
    def __init__(self, base_url="https://payroll-management.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.employee_token = None
        self.employee_id = None
        self.employee_email = None
        self.test_photo_urls = []  # Store photo URLs for testing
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

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200, files=None):
        """Make HTTP request with error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        # Don't set Content-Type for multipart requests
        if not files:
            headers['Content-Type'] = 'application/json'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                if files is not None:
                    # For multipart form data
                    response = requests.post(url, data=data, files=files, headers={k: v for k, v in headers.items() if k != 'Content-Type'}, timeout=10)
                else:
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
                response_data = {
                    "status_code": response.status_code, 
                    "text": response.text[:500],  # Limit text length
                    "content_type": response.headers.get('content-type', 'unknown')
                }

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

        return True

    def create_test_photo_data(self):
        """Create test photo data (JPEG format)"""
        # Create a minimal JPEG file header
        jpeg_header = bytes([
            0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01,
            0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43,
            0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
            0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12,
            0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20,
            0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29,
            0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32,
            0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xD9
        ])
        return jpeg_header

    def test_attendance_creation_with_photo_upload(self):
        """Test attendance creation with photo upload using local storage"""
        if not self.employee_token:
            return self.log_test("Attendance Creation with Photo Upload", False, "No employee token available")

        # Create test photo data
        photo_data = self.create_test_photo_data()
        
        # Prepare multipart form data
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing photo upload with local storage'
        }
        
        files = {
            'photo': ('test_photo.jpg', photo_data, 'image/jpeg')
        }
        
        success, response = self.make_request(
            'POST', 'attendance', form_data, self.employee_token, files=files
        )
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url:
                self.test_photo_urls.append(photo_url)
                message = f"Attendance created with photo upload. Photo URL: {photo_url}"
                
                # Verify photo URL format matches new endpoint
                if photo_url.startswith('/api/photos/'):
                    message += " (Correct URL format for new endpoint)"
                else:
                    message += " (Incorrect URL format)"
                    success = False
            else:
                message = "Attendance created but no photo URL returned"
                success = False
        else:
            message = f"Attendance creation with photo failed: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance Creation with Photo Upload", success, message, response)

    def test_photo_directory_structure(self):
        """Test that photos are saved to correct directory structure"""
        if not self.test_photo_urls:
            return self.log_test("Photo Directory Structure", False, "No photo URLs to test")

        # Test the first photo URL
        photo_url = self.test_photo_urls[0]
        
        # Extract path components from URL: /api/photos/{year}/{month}/{day}/{filename}
        url_parts = photo_url.split('/')
        if len(url_parts) >= 6 and url_parts[1] == 'api' and url_parts[2] == 'photos':
            year = url_parts[3]
            month = url_parts[4]
            day = url_parts[5]
            filename = url_parts[6]
            
            # Verify format
            current_year = datetime.now().strftime('%Y')
            if year == current_year and '-' in month and len(day) == 2:
                message = f"Photo URL has correct directory structure: {year}/{month}/{day}/{filename}"
                success = True
            else:
                message = f"Photo URL has incorrect directory structure: {year}/{month}/{day}/{filename}"
                success = False
        else:
            message = f"Photo URL format is invalid: {photo_url}"
            success = False
        
        return self.log_test("Photo Directory Structure", success, message, {"photo_url": photo_url})

    def test_new_photo_serving_endpoint(self):
        """Test the new photo serving endpoint: GET /api/photos/{year}/{month}/{day}/{filename}"""
        if not self.test_photo_urls:
            return self.log_test("New Photo Serving Endpoint", False, "No photo URLs to test")

        photo_url = self.test_photo_urls[0]
        
        # Make request to the photo serving endpoint
        # Remove the leading slash and 'api/' to construct the endpoint
        endpoint = photo_url[5:]  # Remove '/api/' prefix
        
        success, response = self.make_request('GET', endpoint, expected_status=200)
        
        if success:
            content_type = response.get('content_type', '')
            if 'image' in content_type.lower():
                message = f"Photo served successfully with correct content type: {content_type}"
            else:
                message = f"Photo served but incorrect content type: {content_type}"
                success = False
        else:
            status_code = response.get('status_code', 'unknown')
            message = f"Photo serving failed with status {status_code}: {response.get('text', '')[:100]}"
        
        return self.log_test("New Photo Serving Endpoint", success, message, response)

    def test_photo_url_generation(self):
        """Test that photo URLs are generated correctly using new endpoint format"""
        if not self.employee_token:
            return self.log_test("Photo URL Generation", False, "No employee token available")

        # Create another attendance with photo to test URL generation
        photo_data = self.create_test_photo_data()
        
        form_data = {
            'type': 'time_out',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing URL generation'
        }
        
        files = {
            'photo': ('url_test_photo.jpg', photo_data, 'image/jpeg')
        }
        
        success, response = self.make_request(
            'POST', 'attendance', form_data, self.employee_token, files=files
        )
        
        if success:
            photo_url = response.get('photo_url')
            if photo_url:
                self.test_photo_urls.append(photo_url)
                
                # Verify URL format: /api/photos/{year}/{month}/{day}/{filename}
                url_pattern = r'^/api/photos/\d{4}/\d{2}-\w+/\d{2}/.+\.jpg$'
                import re
                if re.match(url_pattern, photo_url):
                    message = f"Photo URL generated correctly: {photo_url}"
                else:
                    message = f"Photo URL format incorrect: {photo_url}"
                    success = False
            else:
                message = "No photo URL generated"
                success = False
        else:
            message = f"Failed to create attendance for URL test: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Photo URL Generation", success, message, response)

    def test_photo_accessibility_via_serving_endpoint(self):
        """Test photo accessibility via the direct serving endpoint"""
        if len(self.test_photo_urls) < 2:
            return self.log_test("Photo Accessibility via Serving Endpoint", False, "Need at least 2 photo URLs to test")

        successful_requests = 0
        total_requests = len(self.test_photo_urls)
        
        for i, photo_url in enumerate(self.test_photo_urls):
            endpoint = photo_url[5:]  # Remove '/api/' prefix
            success, response = self.make_request('GET', endpoint, expected_status=200)
            
            if success:
                successful_requests += 1
        
        if successful_requests == total_requests:
            message = f"All {total_requests} photos accessible via serving endpoint"
            success = True
        else:
            message = f"Only {successful_requests}/{total_requests} photos accessible via serving endpoint"
            success = False
        
        return self.log_test("Photo Accessibility via Serving Endpoint", success, message, {
            "successful": successful_requests,
            "total": total_requests
        })

    def test_multipart_form_data_photo_uploads(self):
        """Test multipart form data photo uploads work correctly"""
        if not self.employee_token:
            return self.log_test("Multipart Form Data Photo Uploads", False, "No employee token available")

        # Test with different photo formats and sizes
        test_cases = [
            ('small_photo.jpg', self.create_test_photo_data()),
            ('large_photo.jpg', self.create_test_photo_data() * 10),  # Larger photo
        ]
        
        successful_uploads = 0
        
        for filename, photo_data in test_cases:
            form_data = {
                'type': 'time_in',
                'location': json.dumps({
                    "latitude": 14.5995,
                    "longitude": 120.9842,
                    "address": "Manila, Philippines"
                }),
                'comment': f'Testing multipart upload with {filename}'
            }
            
            files = {
                'photo': (filename, photo_data, 'image/jpeg')
            }
            
            success, response = self.make_request(
                'POST', 'attendance', form_data, self.employee_token, files=files
            )
            
            if success and response.get('photo_url'):
                successful_uploads += 1
                self.test_photo_urls.append(response.get('photo_url'))
        
        if successful_uploads == len(test_cases):
            message = f"All {len(test_cases)} multipart photo uploads successful"
            success = True
        else:
            message = f"Only {successful_uploads}/{len(test_cases)} multipart photo uploads successful"
            success = False
        
        return self.log_test("Multipart Form Data Photo Uploads", success, message, {
            "successful": successful_uploads,
            "total": len(test_cases)
        })

    def test_attendance_records_include_photo_urls(self):
        """Test that attendance records include proper photo URLs"""
        if not self.employee_token:
            return self.log_test("Attendance Records Include Photo URLs", False, "No employee token available")

        success, response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        if success:
            records_with_photos = 0
            total_records = len(response) if isinstance(response, list) else 0
            
            for record in response:
                if record.get('photo_url'):
                    records_with_photos += 1
                    # Verify photo URL format
                    photo_url = record.get('photo_url')
                    if not photo_url.startswith('/api/photos/'):
                        message = f"Found {records_with_photos} records with photos but incorrect URL format"
                        return self.log_test("Attendance Records Include Photo URLs", False, message, response)
            
            if records_with_photos > 0:
                message = f"Found {records_with_photos}/{total_records} attendance records with proper photo URLs"
                success = True
            else:
                message = f"No attendance records with photo URLs found out of {total_records} records"
                success = False
        else:
            message = f"Failed to get attendance records: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Attendance Records Include Photo URLs", success, message, response)

    def test_photo_stats_endpoint(self):
        """Test photo stats endpoint for admin users"""
        if not self.admin_token:
            return self.log_test("Photo Stats Endpoint", False, "No admin token available")

        success, response = self.make_request('GET', 'photos/stats', token=self.admin_token)
        
        if success:
            required_fields = ['total_photos', 'total_size_bytes', 'total_size_mb', 'storage_path']
            missing_fields = [field for field in required_fields if field not in response]
            
            if missing_fields:
                message = f"Photo stats missing fields: {missing_fields}"
                success = False
            else:
                total_photos = response.get('total_photos', 0)
                total_size_mb = response.get('total_size_mb', 0)
                message = f"Photo stats retrieved: {total_photos} photos, {total_size_mb} MB total"
        else:
            message = f"Failed to get photo stats: {response.get('detail', 'Unknown error')}"
        
        return self.log_test("Photo Stats Endpoint", success, message, response)

    def test_photo_serving_with_caching_headers(self):
        """Test photo serving with caching headers"""
        if not self.test_photo_urls:
            return self.log_test("Photo Serving with Caching Headers", False, "No photo URLs to test")

        photo_url = self.test_photo_urls[0]
        endpoint = photo_url[5:]  # Remove '/api/' prefix
        
        # Make request and check response headers
        url = f"{self.api_url}/{endpoint}"
        try:
            response = requests.get(url, timeout=10)
            
            if response.status_code == 200:
                cache_control = response.headers.get('Cache-Control', '')
                if 'max-age' in cache_control:
                    message = f"Photo served with caching headers: {cache_control}"
                    success = True
                else:
                    message = f"Photo served but no caching headers found. Headers: {dict(response.headers)}"
                    success = False
            else:
                message = f"Photo serving failed with status {response.status_code}"
                success = False
                
        except Exception as e:
            message = f"Error testing caching headers: {str(e)}"
            success = False
        
        return self.log_test("Photo Serving with Caching Headers", success, message)

    def test_404_handling_for_nonexistent_photos(self):
        """Test 404 handling for non-existent photos"""
        # Test with non-existent photo URL
        fake_endpoint = "photos/2025/01-January/01/nonexistent_photo.jpg"
        
        success, response = self.make_request('GET', fake_endpoint, expected_status=404)
        
        if success:
            message = f"404 correctly returned for non-existent photo: {response.get('detail', 'Photo not found')}"
        else:
            status_code = response.get('status_code', 'unknown')
            message = f"Incorrect status code for non-existent photo: {status_code}"
        
        return self.log_test("404 Handling for Non-existent Photos", success, message, response)

    def test_error_handling_throughout_photo_pipeline(self):
        """Test proper error handling throughout the photo pipeline"""
        if not self.employee_token:
            return self.log_test("Error Handling Throughout Photo Pipeline", False, "No employee token available")

        # Test 1: Attendance creation without photo (should work)
        # Use multipart form data but without photo file
        form_data_no_photo = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing without photo'
        }
        
        success1, response1 = self.make_request(
            'POST', 'attendance', form_data_no_photo, self.employee_token, files={}
        )
        
        # Test 2: Attendance creation with invalid file (should still create attendance)
        form_data_invalid = {
            'type': 'time_out',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'Testing with invalid file'
        }
        
        files_invalid = {
            'photo': ('invalid.txt', b'This is not an image', 'text/plain')
        }
        
        success2, response2 = self.make_request(
            'POST', 'attendance', form_data_invalid, self.employee_token, files=files_invalid
        )
        
        # Both should succeed (graceful fallback)
        if success1 and success2:
            photo_url1 = response1.get('photo_url')
            photo_url2 = response2.get('photo_url')
            
            # Test 1: No photo should result in None photo_url
            # Test 2: Invalid file should still be processed (graceful handling) and create a photo_url
            if photo_url1 is None and photo_url2 is not None:
                message = "Error handling works correctly: attendance created without photo (None URL) and with invalid file (graceful processing)"
                success = True
            else:
                message = f"Error handling issue: unexpected photo URLs - No photo: {photo_url1}, Invalid file: {photo_url2}"
                success = False
        else:
            # Debug information
            debug_info = f"Test1 success: {success1}, response: {response1.get('detail', 'No detail')}"
            debug_info += f" | Test2 success: {success2}, response: {response2.get('detail', 'No detail')}"
            message = f"Error handling failed: attendance creation should succeed even without valid photos. Debug: {debug_info}"
            success = False
        
        return self.log_test("Error Handling Throughout Photo Pipeline", success, message, {
            "no_photo_success": success1,
            "invalid_file_success": success2
        })

    def test_complete_end_to_end_photo_workflow(self):
        """Test complete end-to-end photo workflow (upload → store → serve → display)"""
        if not self.employee_token:
            return self.log_test("Complete End-to-End Photo Workflow", False, "No employee token available")

        # Step 1: Upload photo with attendance
        photo_data = self.create_test_photo_data()
        form_data = {
            'type': 'time_in',
            'location': json.dumps({
                "latitude": 14.5995,
                "longitude": 120.9842,
                "address": "Manila, Philippines"
            }),
            'comment': 'End-to-end workflow test'
        }
        
        files = {
            'photo': ('e2e_test_photo.jpg', photo_data, 'image/jpeg')
        }
        
        # Upload
        upload_success, upload_response = self.make_request(
            'POST', 'attendance', form_data, self.employee_token, files=files
        )
        
        if not upload_success:
            return self.log_test("Complete End-to-End Photo Workflow", False, "Photo upload failed")
        
        photo_url = upload_response.get('photo_url')
        if not photo_url:
            return self.log_test("Complete End-to-End Photo Workflow", False, "No photo URL returned")
        
        # Step 2: Verify storage (URL format)
        if not photo_url.startswith('/api/photos/'):
            return self.log_test("Complete End-to-End Photo Workflow", False, "Incorrect photo URL format")
        
        # Step 3: Serve photo
        endpoint = photo_url[5:]  # Remove '/api/' prefix
        serve_success, serve_response = self.make_request('GET', endpoint, expected_status=200)
        
        if not serve_success:
            return self.log_test("Complete End-to-End Photo Workflow", False, "Photo serving failed")
        
        # Step 4: Verify photo in attendance record
        records_success, records_response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        if not records_success:
            return self.log_test("Complete End-to-End Photo Workflow", False, "Failed to retrieve attendance records")
        
        # Find the record with our photo
        found_photo = False
        for record in records_response:
            if record.get('photo_url') == photo_url:
                found_photo = True
                break
        
        if found_photo:
            message = f"Complete end-to-end workflow successful: Upload → Store → Serve → Display all working. Photo URL: {photo_url}"
            success = True
        else:
            message = "End-to-end workflow failed: photo not found in attendance records"
            success = False
        
        return self.log_test("Complete End-to-End Photo Workflow", success, message, {
            "photo_url": photo_url,
            "upload_success": upload_success,
            "serve_success": serve_success,
            "records_success": records_success,
            "found_in_records": found_photo
        })

    def run_local_photo_storage_tests(self):
        """Run all local photo storage system tests"""
        print("📸 Starting Local Photo Storage System Tests")
        print("=" * 70)
        
        # Setup test environment
        if not self.setup_test_environment():
            print("❌ Failed to setup test environment")
            return False
        
        print("\n📤 Photo Upload and Storage Tests")
        print("-" * 50)
        self.test_attendance_creation_with_photo_upload()
        self.test_photo_directory_structure()
        self.test_multipart_form_data_photo_uploads()
        
        print("\n🔗 Photo Serving Endpoint Tests")
        print("-" * 50)
        self.test_new_photo_serving_endpoint()
        self.test_photo_url_generation()
        self.test_photo_accessibility_via_serving_endpoint()
        
        print("\n📊 Integration and Management Tests")
        print("-" * 50)
        self.test_attendance_records_include_photo_urls()
        self.test_photo_stats_endpoint()
        
        print("\n🛡️ Performance and Error Handling Tests")
        print("-" * 50)
        self.test_photo_serving_with_caching_headers()
        self.test_404_handling_for_nonexistent_photos()
        self.test_error_handling_throughout_photo_pipeline()
        
        print("\n🔄 End-to-End Workflow Test")
        print("-" * 50)
        self.test_complete_end_to_end_photo_workflow()
        
        print("=" * 70)
        print(f"🏁 Local Photo Storage Tests Complete: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("✅ All local photo storage tests PASSED!")
        else:
            print(f"❌ {self.tests_run - self.tests_passed} local photo storage tests FAILED!")
            
        return self.tests_passed == self.tests_run

if __name__ == "__main__":
    print("🚀 Starting Local Photo Storage System Testing")
    print("=" * 80)
    print("Testing complete local photo storage implementation including:")
    print("- Photo upload with attendance creation")
    print("- Directory structure organization (YYYY/MM/DD)")
    print("- New photo serving endpoint: GET /api/photos/{year}/{month}/{day}/{filename}")
    print("- Photo URL generation and accessibility")
    print("- Multipart form data handling")
    print("- Integration with attendance records")
    print("- Photo statistics for admin users")
    print("- Performance with caching headers")
    print("- Error handling and 404 responses")
    print("- Complete end-to-end workflow")
    print("=" * 80)
    
    # Run local photo storage tests
    local_photo_tester = LocalPhotoStorageTester()
    success = local_photo_tester.run_local_photo_storage_tests()
    
    print("\n" + "=" * 80)
    print("🏁 FINAL RESULTS")
    print("=" * 80)
    
    print(f"Local Photo Storage System Tests: {local_photo_tester.tests_passed}/{local_photo_tester.tests_run} passed")
    
    if success:
        print("✅ ALL TESTS PASSED! Local photo storage system is fully functional.")
        print("✅ System is ready for production with local photo storage and serving capabilities.")
    else:
        print(f"❌ {local_photo_tester.tests_run - local_photo_tester.tests_passed} tests FAILED! Please review the issues above.")
        
    sys.exit(0 if success else 1)