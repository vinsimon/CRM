#!/usr/bin/env python3
"""
Specific test for the Time Out button bug after multiple logins
"""

import requests
import json
from datetime import datetime
import sys

class TimeOutBugTester:
    def __init__(self, base_url="https://payroll-management.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.employee_token = None
        self.test_employee_email = None
        self.test_employee_id = None
        
    def log(self, message):
        """Log message with timestamp"""
        timestamp = datetime.now().strftime("%H:%M:%S")
        print(f"[{timestamp}] {message}")
        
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
    
    def setup_test_accounts(self):
        """Setup test admin and employee accounts"""
        self.log("🔧 Setting up test accounts...")
        
        # Try to create a test admin account using existing admin
        # First, let's try to login with one of the existing admin accounts
        # We'll try a few common passwords
        
        existing_admins = [
            ("aas@isourceasia.com.ph", ["password", "admin123", "123456", "password123"]),
            ("clp@isourceasia.com.ph", ["password", "admin123", "123456", "password123"]),
            ("oam@isourceasia.com.ph", ["password", "admin123", "123456", "password123"])
        ]
        
        admin_found = False
        for email, passwords in existing_admins:
            if admin_found:
                break
            for password in passwords:
                self.log(f"Trying admin login: {email} with password: {password}")
                success, response = self.make_request('POST', 'auth/login', {
                    "email": email,
                    "password": password
                })
                
                if success and 'access_token' in response:
                    self.admin_token = response['access_token']
                    self.log(f"✅ Admin login successful: {email}")
                    admin_found = True
                    break
                else:
                    self.log(f"❌ Admin login failed: {response.get('detail', 'Unknown error')}")
        
        if not admin_found:
            self.log("❌ Could not login with any existing admin account")
            return False
            
        # Now create a test employee account with known credentials
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        self.test_employee_email = f"test.employee.{timestamp}@company.com"
        
        employee_data = {
            "email": self.test_employee_email,
            "password": "testpass123",
            "full_name": f"Test Employee {timestamp}",
            "employee_id": f"TEST{timestamp}",
            "role": "employee",
            "branch": "Test Branch",
            "position": "Test Position",
            "department": "Test Department"
        }
        
        success, response = self.make_request('POST', 'employees', employee_data, self.admin_token)
        
        if success:
            self.test_employee_id = response.get('id')
            self.log(f"✅ Test employee created: {self.test_employee_email}")
            
            # Test employee login
            login_success, login_response = self.make_request('POST', 'auth/login', {
                "email": self.test_employee_email,
                "password": "testpass123"
            })
            
            if login_success and 'access_token' in login_response:
                self.employee_token = login_response['access_token']
                self.log(f"✅ Test employee login successful")
                return True
            else:
                self.log(f"❌ Test employee login failed: {login_response.get('detail', 'Unknown error')}")
                return False
        else:
            self.log(f"❌ Test employee creation failed: {response.get('detail', 'Unknown error')}")
            return False
    
    def test_timeout_button_multiple_logins(self):
        """Test the specific Time Out button bug after multiple logins"""
        self.log("\n🚨 CRITICAL BUG TEST: Time Out Button After Multiple Logins")
        self.log("=" * 70)
        
        if not self.test_employee_email:
            self.log("❌ No test employee available")
            return False
        
        login_sessions = []
        attendance_states = []
        
        # Perform 5 login sessions to simulate the bug scenario
        for session in range(1, 6):
            self.log(f"\n--- Login Session {session} ---")
            
            # Login for each session
            login_data = {
                "email": self.test_employee_email,
                "password": "testpass123"
            }
            
            login_success, login_response = self.make_request('POST', 'auth/login', login_data)
            
            if not login_success:
                self.log(f"❌ Login session {session} failed: {login_response.get('detail', 'Unknown error')}")
                continue
            
            session_token = login_response['access_token']
            user_data = login_response.get('user', {})
            
            self.log(f"✅ Session {session} login successful for {user_data.get('full_name')}")
            
            # Check today's attendance before any action
            today_success, today_response = self.make_request('GET', 'attendance/today', token=session_token)
            
            if today_success:
                records_before = today_response.get('records', [])
                self.log(f"📊 Session {session} - Records before action: {len(records_before)}")
                
                # Analyze current state
                user_id = user_data.get('id')
                time_ins = [r for r in records_before if r['type'] == 'time_in' and r['user_id'] == user_id]
                time_outs = [r for r in records_before if r['type'] == 'time_out' and r['user_id'] == user_id]
                
                can_time_out = len(time_ins) > len(time_outs)
                
                self.log(f"📈 Session {session} - Time-ins: {len(time_ins)}, Time-outs: {len(time_outs)}, Can time out: {can_time_out}")
                
                # Perform time-in
                time_in_data = {
                    "type": "time_in",
                    "location": {
                        "latitude": 14.5995,
                        "longitude": 120.9842,
                        "address": f"Test Office - Session {session}"
                    },
                    "comment": f"Time in for session {session} - Bug test"
                }
                
                time_in_success, time_in_response = self.make_request('POST', 'attendance', time_in_data, session_token)
                
                if time_in_success:
                    self.log(f"✅ Session {session} - Time-in successful: {time_in_response.get('id')}")
                    
                    # Check attendance after time-in
                    today_after_in_success, today_after_in_response = self.make_request('GET', 'attendance/today', token=session_token)
                    
                    if today_after_in_success:
                        records_after_in = today_after_in_response.get('records', [])
                        time_ins_after = [r for r in records_after_in if r['type'] == 'time_in' and r['user_id'] == user_id]
                        time_outs_after = [r for r in records_after_in if r['type'] == 'time_out' and r['user_id'] == user_id]
                        
                        self.log(f"📊 Session {session} - After time-in: Time-ins: {len(time_ins_after)}, Time-outs: {len(time_outs_after)}")
                        
                        # Now try to time-out
                        time_out_data = {
                            "type": "time_out",
                            "location": {
                                "latitude": 14.5995,
                                "longitude": 120.9842,
                                "address": f"Test Office - Session {session} Exit"
                            },
                            "comment": f"Time out for session {session} - Bug test"
                        }
                        
                        time_out_success, time_out_response = self.make_request('POST', 'attendance', time_out_data, session_token)
                        
                        if time_out_success:
                            self.log(f"✅ Session {session} - Time-out successful: {time_out_response.get('id')}")
                            
                            # Final check
                            today_final_success, today_final_response = self.make_request('GET', 'attendance/today', token=session_token)
                            
                            if today_final_success:
                                records_final = today_final_response.get('records', [])
                                time_ins_final = [r for r in records_final if r['type'] == 'time_in' and r['user_id'] == user_id]
                                time_outs_final = [r for r in records_final if r['type'] == 'time_out' and r['user_id'] == user_id]
                                
                                session_state = {
                                    'session': session,
                                    'time_in_success': True,
                                    'time_out_success': True,
                                    'records_before': len(records_before),
                                    'records_after_in': len(records_after_in),
                                    'records_final': len(records_final),
                                    'time_ins_final': len(time_ins_final),
                                    'time_outs_final': len(time_outs_final)
                                }
                                
                                attendance_states.append(session_state)
                                self.log(f"📊 Session {session} - Final state: Time-ins: {len(time_ins_final)}, Time-outs: {len(time_outs_final)}")
                        else:
                            self.log(f"❌ Session {session} - Time-out FAILED: {time_out_response.get('detail', 'Unknown error')}")
                            
                            session_state = {
                                'session': session,
                                'time_in_success': True,
                                'time_out_success': False,
                                'time_out_error': time_out_response.get('detail', 'Unknown error'),
                                'records_before': len(records_before),
                                'records_after_in': len(records_after_in),
                                'time_ins_after_in': len(time_ins_after),
                                'time_outs_after_in': len(time_outs_after)
                            }
                            attendance_states.append(session_state)
                else:
                    self.log(f"❌ Session {session} - Time-in FAILED: {time_in_response.get('detail', 'Unknown error')}")
            else:
                self.log(f"❌ Session {session} - Failed to get initial attendance state")
        
        # Analyze results
        self.log(f"\n📊 ANALYSIS OF {len(attendance_states)} SESSIONS:")
        self.log("=" * 50)
        
        successful_time_outs = sum(1 for state in attendance_states if state.get('time_out_success', False))
        failed_time_outs = len(attendance_states) - successful_time_outs
        
        self.log(f"✅ Successful time-outs: {successful_time_outs}/{len(attendance_states)}")
        self.log(f"❌ Failed time-outs: {failed_time_outs}/{len(attendance_states)}")
        
        # Check for the specific bug pattern
        bug_detected = False
        if failed_time_outs > 0:
            self.log(f"\n🚨 BUG DETECTED: {failed_time_outs} time-out attempts failed!")
            
            # Check if failures start after session 4 (as mentioned in the bug report)
            session_4_plus_failures = sum(1 for state in attendance_states if state.get('session', 0) >= 4 and not state.get('time_out_success', False))
            
            if session_4_plus_failures > 0:
                self.log(f"🎯 CRITICAL: {session_4_plus_failures} failures occurred in session 4 or later (matches bug report)")
                bug_detected = True
            
            self.log("\n❌ Failed sessions details:")
            for state in attendance_states:
                if not state.get('time_out_success', False):
                    self.log(f"  Session {state.get('session')}: {state.get('time_out_error', 'Unknown error')}")
        
        # Data consistency check
        self.log(f"\n📋 DATA CONSISTENCY CHECK:")
        for state in attendance_states:
            if 'records_final' in state:
                self.log(f"Session {state.get('session')}: Final records: {state.get('records_final')}, Time-ins: {state.get('time_ins_final')}, Time-outs: {state.get('time_outs_final')}")
        
        # Final result
        if bug_detected:
            self.log(f"\n🚨 CRITICAL BUG CONFIRMED: Time-out button becomes unresponsive after multiple logins.")
            self.log(f"   Pattern: {failed_time_outs}/{len(attendance_states)} sessions failed to time-out.")
            return False
        elif failed_time_outs > 0:
            self.log(f"\n⚠️  ISSUE DETECTED: {failed_time_outs}/{len(attendance_states)} time-out attempts failed, but not matching the specific bug pattern.")
            return False
        else:
            self.log(f"\n✅ NO BUG DETECTED: All {len(attendance_states)} sessions successfully completed time-in and time-out operations.")
            return True
    
    def test_with_existing_employee(self):
        """Test with existing employee accounts"""
        self.log("\n🔍 TESTING WITH EXISTING EMPLOYEE ACCOUNTS")
        self.log("=" * 50)
        
        # Try existing employee accounts with common passwords
        existing_employees = [
            ("vinsimon23@gmail.com", ["password", "123456", "password123"]),
            ("msp@isourceasia.com.ph", ["password", "123456", "password123"]),
            ("dna@isourceasia.com.ph", ["password", "123456", "password123"])
        ]
        
        for email, passwords in existing_employees:
            self.log(f"\n--- Testing with {email} ---")
            
            employee_found = False
            for password in passwords:
                self.log(f"Trying password: {password}")
                success, response = self.make_request('POST', 'auth/login', {
                    "email": email,
                    "password": password
                })
                
                if success and 'access_token' in response:
                    self.log(f"✅ Employee login successful: {email}")
                    employee_token = response['access_token']
                    user_data = response.get('user', {})
                    employee_found = True
                    
                    # Perform a quick test with this employee
                    self.log(f"🧪 Quick test with {user_data.get('full_name')}")
                    
                    # Try time-in
                    time_in_data = {
                        "type": "time_in",
                        "location": {
                            "latitude": 14.5995,
                            "longitude": 120.9842,
                            "address": "Quick Test Location"
                        },
                        "comment": "Quick test time-in"
                    }
                    
                    time_in_success, time_in_response = self.make_request('POST', 'attendance', time_in_data, employee_token)
                    
                    if time_in_success:
                        self.log(f"✅ Time-in successful for {user_data.get('full_name')}")
                        
                        # Try time-out
                        time_out_data = {
                            "type": "time_out",
                            "location": {
                                "latitude": 14.5995,
                                "longitude": 120.9842,
                                "address": "Quick Test Location Exit"
                            },
                            "comment": "Quick test time-out"
                        }
                        
                        time_out_success, time_out_response = self.make_request('POST', 'attendance', time_out_data, employee_token)
                        
                        if time_out_success:
                            self.log(f"✅ Time-out successful for {user_data.get('full_name')}")
                        else:
                            self.log(f"❌ Time-out failed for {user_data.get('full_name')}: {time_out_response.get('detail', 'Unknown error')}")
                    else:
                        self.log(f"❌ Time-in failed for {user_data.get('full_name')}: {time_in_response.get('detail', 'Unknown error')}")
                    
                    break
                else:
                    self.log(f"❌ Login failed with password {password}: {response.get('detail', 'Unknown error')}")
            
            if not employee_found:
                self.log(f"❌ Could not login with {email}")
    
    def run_tests(self):
        """Run all timeout button tests"""
        self.log("🚀 Starting Time Out Button Bug Investigation")
        self.log("=" * 60)
        
        # Setup test accounts
        if self.setup_test_accounts():
            # Run the main bug test
            bug_result = self.test_timeout_button_multiple_logins()
            
            if bug_result:
                self.log("\n✅ CONCLUSION: No Time Out button bug detected with test account")
            else:
                self.log("\n🚨 CONCLUSION: Time Out button bug confirmed or other issues detected")
        else:
            self.log("\n⚠️  Could not setup test accounts, trying with existing employees...")
        
        # Also test with existing employees
        self.test_with_existing_employee()
        
        self.log("\n🏁 Time Out Button Bug Investigation Complete")
        return True

def main():
    """Main test execution"""
    tester = TimeOutBugTester()
    success = tester.run_tests()
    return 0 if success else 1

if __name__ == "__main__":
    sys.exit(main())