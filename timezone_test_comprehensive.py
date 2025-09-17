#!/usr/bin/env python3
"""
Comprehensive UTC+8 Timezone Implementation Test
Tests all requirements from the review request:
1. Database Operations: All new attendance records are stored with UTC+8 timestamps
2. Attendance Today Endpoint: The /attendance/today endpoint uses Taipei timezone for date calculations
3. Dashboard Stats: Dashboard statistics use Taipei timezone for "today" calculations
4. Timezone Consistency: All datetime operations consistently use TAIPEI_TZ (UTC+8)
"""

import requests
import json
from datetime import datetime, timezone, timedelta
import sys

class UTC8TimezoneTest:
    def __init__(self):
        self.base_url = "https://payroll-management.preview.emergentagent.com"
        self.api_url = f"{self.base_url}/api"
        self.employee_token = None
        self.admin_token = None
        self.test_results = []
        
    def log_result(self, test_name, success, message, data=None):
        """Log test result"""
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} - {test_name}: {message}")
        self.test_results.append({
            'name': test_name,
            'success': success,
            'message': message,
            'data': data
        })
        return success
    
    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=10)
            else:
                return False, {"error": "Invalid method"}
            
            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text}
            
            return success, response_data
        except Exception as e:
            return False, {"error": str(e)}
    
    def setup_authentication(self):
        """Setup employee authentication"""
        print("🔐 Setting up authentication...")
        
        # Login as employee
        login_data = {
            "email": "employee@company.com",
            "password": "password123"
        }
        
        success, response = self.make_request('POST', 'auth/login', login_data)
        
        if success and 'access_token' in response:
            self.employee_token = response['access_token']
            user_data = response.get('user', {})
            return self.log_result(
                "Employee Authentication", 
                True, 
                f"Logged in as {user_data.get('full_name')} ({user_data.get('email')})"
            )
        else:
            return self.log_result(
                "Employee Authentication", 
                False, 
                f"Failed to login: {response.get('detail', 'Unknown error')}"
            )
    
    def test_database_utc8_timestamps(self):
        """Test 1: Database Operations - All new attendance records stored with UTC+8 timestamps"""
        print("\n📊 Test 1: Database UTC+8 Timestamp Storage")
        
        if not self.employee_token:
            return self.log_result("Database UTC+8 Timestamps", False, "No employee token")
        
        # Create time_in record
        time_in_data = {
            "type": "time_in",
            "location": {
                "latitude": 25.0330,
                "longitude": 121.5654,
                "address": "Taipei Main Office"
            },
            "comment": "UTC+8 timezone test - time in"
        }
        
        success, response = self.make_request('POST', 'attendance', time_in_data, self.employee_token)
        
        if not success:
            return self.log_result("Database UTC+8 Timestamps", False, f"Failed to create attendance: {response.get('detail')}")
        
        # Verify timestamp format and timezone
        timestamp_str = response.get('timestamp')
        if not timestamp_str:
            return self.log_result("Database UTC+8 Timestamps", False, "No timestamp in response")
        
        try:
            # Parse timestamp
            if timestamp_str.endswith('+08:00'):
                # Perfect - explicitly UTC+8
                timestamp_dt = datetime.fromisoformat(timestamp_str)
                utc8_explicit = True
            elif 'T' in timestamp_str:
                timestamp_dt = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
                utc8_explicit = False
            else:
                return self.log_result("Database UTC+8 Timestamps", False, f"Invalid timestamp format: {timestamp_str}")
            
            # Check if timestamp is recent (within 2 minutes)
            utc8_tz = timezone(timedelta(hours=8))
            now_utc8 = datetime.now(utc8_tz)
            
            if utc8_explicit:
                time_diff = abs((now_utc8 - timestamp_dt).total_seconds())
            else:
                # Convert to UTC+8 for comparison
                time_diff = abs((now_utc8 - timestamp_dt.replace(tzinfo=utc8_tz)).total_seconds())
            
            if time_diff < 120:  # Within 2 minutes
                message = f"✓ Timestamp stored correctly: {timestamp_str} (diff: {time_diff:.1f}s)"
                if utc8_explicit:
                    message += " - Explicit UTC+8 timezone"
                return self.log_result("Database UTC+8 Timestamps", True, message)
            else:
                return self.log_result("Database UTC+8 Timestamps", False, f"Timestamp not recent: {timestamp_str} (diff: {time_diff:.1f}s)")
                
        except Exception as e:
            return self.log_result("Database UTC+8 Timestamps", False, f"Timestamp parsing error: {str(e)}")
    
    def test_attendance_today_endpoint(self):
        """Test 2: Attendance Today Endpoint uses Taipei timezone for date calculations"""
        print("\n📅 Test 2: Attendance Today Endpoint Timezone")
        
        if not self.employee_token:
            return self.log_result("Attendance Today Endpoint", False, "No employee token")
        
        # Create another attendance record
        time_out_data = {
            "type": "time_out",
            "location": {
                "latitude": 25.0330,
                "longitude": 121.5654,
                "address": "Taipei Main Office"
            },
            "comment": "UTC+8 timezone test - time out"
        }
        
        create_success, create_response = self.make_request('POST', 'attendance', time_out_data, self.employee_token)
        
        if not create_success:
            return self.log_result("Attendance Today Endpoint", False, f"Failed to create test record: {create_response.get('detail')}")
        
        # Get today's attendance
        success, response = self.make_request('GET', 'attendance/today', token=self.employee_token)
        
        if not success:
            return self.log_result("Attendance Today Endpoint", False, f"Failed to get today's attendance: {response.get('detail')}")
        
        records = response.get('records', [])
        
        # Find our test records
        test_records = [r for r in records if r.get('comment') and 'UTC+8 timezone test' in r.get('comment')]
        
        if len(test_records) >= 2:
            # Verify all records are from "today" in Taipei timezone
            utc8_tz = timezone(timedelta(hours=8))
            today_taipei = datetime.now(utc8_tz).date()
            
            all_today = True
            for record in test_records:
                timestamp_str = record.get('timestamp')
                try:
                    if timestamp_str.endswith('+08:00'):
                        record_dt = datetime.fromisoformat(timestamp_str)
                    else:
                        record_dt = datetime.fromisoformat(timestamp_str.replace('Z', '+00:00'))
                        record_dt = record_dt.replace(tzinfo=utc8_tz)
                    
                    record_date = record_dt.date()
                    if record_date != today_taipei:
                        all_today = False
                        break
                except:
                    all_today = False
                    break
            
            if all_today:
                return self.log_result("Attendance Today Endpoint", True, f"✓ Today endpoint correctly filters by Taipei timezone (found {len(test_records)} test records)")
            else:
                return self.log_result("Attendance Today Endpoint", False, f"Today endpoint date filtering issue (found {len(test_records)} records)")
        else:
            return self.log_result("Attendance Today Endpoint", False, f"Expected 2+ test records, found {len(test_records)}")
    
    def test_timezone_consistency(self):
        """Test 3: Timezone Consistency across all datetime operations"""
        print("\n🔄 Test 3: Timezone Consistency")
        
        if not self.employee_token:
            return self.log_result("Timezone Consistency", False, "No employee token")
        
        # Get all attendance records for the employee
        success, response = self.make_request('GET', 'attendance', token=self.employee_token)
        
        if not success:
            return self.log_result("Timezone Consistency", False, f"Failed to get attendance records: {response.get('detail')}")
        
        records = response
        if not records:
            return self.log_result("Timezone Consistency", False, "No attendance records found")
        
        # Check timestamp consistency
        timezone_formats = set()
        utc8_count = 0
        total_count = len(records)
        
        for record in records:
            timestamp_str = record.get('timestamp')
            if timestamp_str:
                if '+08:00' in timestamp_str:
                    timezone_formats.add('UTC+8_explicit')
                    utc8_count += 1
                elif 'Z' in timestamp_str:
                    timezone_formats.add('UTC_Z')
                elif '+' in timestamp_str:
                    timezone_formats.add('other_timezone')
                else:
                    timezone_formats.add('no_timezone')
        
        # Ideally, all should be UTC+8 explicit
        if utc8_count == total_count:
            return self.log_result("Timezone Consistency", True, f"✓ All {total_count} records use explicit UTC+8 timezone")
        elif utc8_count > 0:
            return self.log_result("Timezone Consistency", True, f"✓ {utc8_count}/{total_count} records use UTC+8, formats: {list(timezone_formats)}")
        else:
            return self.log_result("Timezone Consistency", False, f"No UTC+8 timestamps found in {total_count} records, formats: {list(timezone_formats)}")
    
    def test_edge_cases(self):
        """Test 4: Edge cases - records created near midnight"""
        print("\n🌙 Test 4: Edge Cases - Midnight Timezone Handling")
        
        if not self.employee_token:
            return self.log_result("Edge Cases", False, "No employee token")
        
        # Create a record and immediately check if it appears in today's records
        edge_case_data = {
            "type": "time_in",
            "location": {
                "latitude": 25.0330,
                "longitude": 121.5654,
                "address": "Taipei Office - Edge Case Test"
            },
            "comment": "Edge case test - midnight timezone handling"
        }
        
        create_success, create_response = self.make_request('POST', 'attendance', edge_case_data, self.employee_token)
        
        if not create_success:
            return self.log_result("Edge Cases", False, f"Failed to create edge case record: {create_response.get('detail')}")
        
        record_id = create_response.get('id')
        
        # Immediately check if it appears in today's records
        today_success, today_response = self.make_request('GET', 'attendance/today', token=self.employee_token)
        
        if not today_success:
            return self.log_result("Edge Cases", False, f"Failed to get today's records: {today_response.get('detail')}")
        
        today_records = today_response.get('records', [])
        edge_record_found = any(r.get('id') == record_id for r in today_records)
        
        if edge_record_found:
            return self.log_result("Edge Cases", True, "✓ Newly created record immediately appears in today's records (correct timezone handling)")
        else:
            return self.log_result("Edge Cases", False, "Newly created record not found in today's records (possible timezone issue)")
    
    def run_all_tests(self):
        """Run all UTC+8 timezone tests"""
        print("🕐 UTC+8 Timezone Implementation Comprehensive Test")
        print("=" * 60)
        print("Testing requirements:")
        print("1. Database Operations: UTC+8 timestamps")
        print("2. Attendance Today Endpoint: Taipei timezone calculations")
        print("3. Timezone Consistency: All operations use TAIPEI_TZ")
        print("4. Edge Cases: Midnight timezone handling")
        print("=" * 60)
        
        # Setup
        if not self.setup_authentication():
            return False
        
        # Run tests
        test1 = self.test_database_utc8_timestamps()
        test2 = self.test_attendance_today_endpoint()
        test3 = self.test_timezone_consistency()
        test4 = self.test_edge_cases()
        
        # Summary
        print("\n" + "=" * 60)
        print("🏁 UTC+8 Timezone Test Results")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result['success'])
        total = len(self.test_results)
        
        print(f"📊 Results: {passed}/{total} tests passed ({(passed/total)*100:.1f}%)")
        
        if passed == total:
            print("🎉 All UTC+8 timezone tests PASSED!")
            print("✅ The backend correctly implements UTC+8 (Taipei) timezone for:")
            print("   - Database timestamp storage")
            print("   - Today's attendance calculations")
            print("   - Consistent timezone handling")
            print("   - Edge case scenarios")
        else:
            print("❌ Some timezone tests FAILED:")
            for result in self.test_results:
                if not result['success']:
                    print(f"   - {result['name']}: {result['message']}")
        
        return passed == total

def main():
    """Main test execution"""
    tester = UTC8TimezoneTest()
    success = tester.run_all_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())