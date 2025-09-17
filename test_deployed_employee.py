#!/usr/bin/env python3

import requests
import sys
import json
import time
from datetime import datetime

class DeployedEmployeeEndpointTester:
    def __init__(self, base_url="https://payroll-management.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.super_admin_token = None
        self.regular_admin_token = None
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

    def make_request(self, method, endpoint, data=None, token=None, expected_status=200):
        """Make HTTP request with error handling"""
        url = f"{self.api_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=15)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=15)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers, timeout=15)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, timeout=15)
            else:
                return False, {"error": "Invalid HTTP method"}

            success = response.status_code == expected_status
            try:
                response_data = response.json()
            except:
                response_data = {"status_code": response.status_code, "text": response.text[:500]}

            return success, response_data

        except requests.exceptions.RequestException as e:
            return False, {"error": str(e)}

    def test_super_admin_authentication(self):
        """Test super admin login with vinsimon23@gmail.com / rEdzErO23"""
        login_data = {
            "email": "vinsimon23@gmail.com",
            "password": "rEdzErO23"
        }
        
        success, response = self.make_request('POST', 'auth/login', login_data, expected_status=200)
        
        if success and 'access_token' in response:
            self.super_admin_token = response['access_token']
            user_data = response.get('user', {})
            is_super_admin = user_data.get('is_super_admin', False)
            
            if is_super_admin:
                message = f"Super admin login successful. Email: {user_data.get('email')}, is_super_admin: {is_super_admin}, Role: {user_data.get('role')}"
            else:
                message = f"Super admin login successful but is_super_admin field is False: {user_data}"
                success = False
        else:
            message = f"Super admin login failed: {response.get('detail', 'Unknown error')} - Status: {response.get('status_code', 'N/A')}"
        
        return self.log_test("Super Admin Authentication", success, message, response)

    def test_regular_admin_authentication(self):
        """Test regular admin login with admin@example.com / admin123"""
        login_data = {
            "email": "admin@example.com",
            "password": "admin123"
        }
        
        success, response = self.make_request('POST', 'auth/login', login_data, expected_status=200)
        
        if success and 'access_token' in response:
            self.regular_admin_token = response['access_token']
            user_data = response.get('user', {})
            permissions = user_data.get('permissions', {})
            
            message = f"Regular admin login successful. Email: {user_data.get('email')}, Role: {user_data.get('role')}, HRIS Access: {permissions.get('hris_access', 'N/A')}, Payroll Access: {permissions.get('payroll_access', 'N/A')}"
        else:
            message = f"Regular admin login failed: {response.get('detail', 'Unknown error')} - Status: {response.get('status_code', 'N/A')}"
        
        return self.log_test("Regular Admin Authentication", success, message, response)

    def test_deployed_employee_endpoint_super_admin(self):
        """Test GET /api/employees on deployed version with super admin credentials"""
        if not self.super_admin_token:
            return self.log_test("Employee Endpoint (Super Admin)", False, "No super admin token available")

        success, response = self.make_request('GET', 'employees', token=self.super_admin_token)
        
        if success:
            if isinstance(response, list):
                employee_count = len(response)
                message = f"Employee endpoint accessible with super admin. Found {employee_count} employees"
                
                # Verify data structure
                if employee_count > 0:
                    first_employee = response[0]
                    required_fields = ['id', 'email', 'full_name', 'role', 'is_super_admin', 'permissions']
                    missing_fields = [field for field in required_fields if field not in first_employee]
                    
                    if missing_fields:
                        message += f" but missing required fields: {missing_fields}"
                        success = False
                    else:
                        message += f" with correct data structure. Sample employee: {first_employee.get('full_name')} ({first_employee.get('email')})"
                else:
                    message += " (empty list - no employees in database)"
            else:
                message = f"Employee endpoint returned unexpected format: {type(response)} - {response}"
                success = False
        else:
            error_detail = response.get('detail', 'Unknown error')
            status_code = response.get('status_code', 'N/A')
            message = f"Employee endpoint failed with super admin: {error_detail} (Status: {status_code})"
        
        return self.log_test("Employee Endpoint (Super Admin)", success, message, response)

    def test_deployed_employee_endpoint_regular_admin(self):
        """Test GET /api/employees on deployed version with regular admin credentials"""
        if not self.regular_admin_token:
            return self.log_test("Employee Endpoint (Regular Admin)", False, "No regular admin token available")

        success, response = self.make_request('GET', 'employees', token=self.regular_admin_token)
        
        if success:
            if isinstance(response, list):
                employee_count = len(response)
                message = f"Employee endpoint accessible with regular admin. Found {employee_count} employees"
                
                # Verify data structure
                if employee_count > 0:
                    first_employee = response[0]
                    required_fields = ['id', 'email', 'full_name', 'role', 'is_super_admin', 'permissions']
                    missing_fields = [field for field in required_fields if field not in first_employee]
                    
                    if missing_fields:
                        message += f" but missing required fields: {missing_fields}"
                        success = False
                    else:
                        message += f" with correct data structure. Sample employee: {first_employee.get('full_name')} ({first_employee.get('email')})"
                else:
                    message += " (empty list - no employees in database)"
            else:
                message = f"Employee endpoint returned unexpected format: {type(response)} - {response}"
                success = False
        else:
            error_detail = response.get('detail', 'Unknown error')
            status_code = response.get('status_code', 'N/A')
            message = f"Employee endpoint failed with regular admin: {error_detail} (Status: {status_code})"
        
        return self.log_test("Employee Endpoint (Regular Admin)", success, message, response)

    def test_permission_enforcement_analysis(self):
        """Analyze permission enforcement for employee endpoint"""
        if not self.regular_admin_token:
            return self.log_test("Permission Enforcement Analysis", False, "No regular admin token available")

        # Get current user info to check permissions
        user_success, user_response = self.make_request('GET', 'auth/me', token=self.regular_admin_token)
        
        if not user_success:
            return self.log_test("Permission Enforcement Analysis", False, f"Failed to get user info: {user_response.get('detail', 'Unknown error')}")

        user_permissions = user_response.get('permissions', {})
        hris_access = user_permissions.get('hris_access', False)
        
        # Test employee endpoint access
        emp_success, emp_response = self.make_request('GET', 'employees', token=self.regular_admin_token)
        
        if hris_access and emp_success:
            message = f"Permission enforcement working correctly: Regular admin has HRIS access ({hris_access}) and can access employee endpoint"
            success = True
        elif not hris_access and not emp_success:
            message = f"Permission enforcement working correctly: Regular admin has no HRIS access ({hris_access}) and cannot access employee endpoint"
            success = True
        elif hris_access and not emp_success:
            message = f"Permission enforcement issue: Regular admin has HRIS access ({hris_access}) but cannot access employee endpoint - Error: {emp_response.get('detail', 'Unknown')}"
            success = False
        elif not hris_access and emp_success:
            message = f"Permission enforcement BUG: Regular admin has no HRIS access ({hris_access}) but can still access employee endpoint - This is a security issue"
            success = False
        else:
            message = f"Permission enforcement unclear: HRIS access: {hris_access}, Endpoint access: {emp_success}"
            success = False
        
        return self.log_test("Permission Enforcement Analysis", success, message, {
            "user_permissions": user_permissions,
            "endpoint_accessible": emp_success,
            "endpoint_response": emp_response
        })

    def test_database_connection_verification(self):
        """Test if database connection is working on deployed version"""
        if not self.super_admin_token:
            return self.log_test("Database Connection Verification", False, "No super admin token available")

        # Test multiple endpoints to verify database connectivity
        endpoints_to_test = [
            ('GET', 'dashboard/stats', 'Dashboard Stats'),
            ('GET', 'admins', 'Admin List'),
            ('GET', 'employees', 'Employee List')
        ]
        
        results = []
        messages = []
        
        for method, endpoint, description in endpoints_to_test:
            success, response = self.make_request(method, endpoint, token=self.super_admin_token)
            
            if success:
                if endpoint == 'dashboard/stats':
                    total_employees = response.get('total_employees', 0)
                    messages.append(f"{description}: ✓ (Total employees: {total_employees})")
                elif endpoint == 'admins':
                    admin_count = len(response) if isinstance(response, list) else 0
                    messages.append(f"{description}: ✓ (Found {admin_count} admins)")
                elif endpoint == 'employees':
                    employee_count = len(response) if isinstance(response, list) else 0
                    messages.append(f"{description}: ✓ (Found {employee_count} employees)")
                results.append(True)
            else:
                error_detail = response.get('detail', 'Unknown error')
                messages.append(f"{description}: ❌ ({error_detail})")
                results.append(False)
        
        all_success = all(results)
        message = ", ".join(messages)
        
        return self.log_test("Database Connection Verification", all_success, message, {"results": results})

    def test_employee_data_structure_validation(self):
        """Validate employee data structure matches frontend expectations"""
        if not self.super_admin_token:
            return self.log_test("Employee Data Structure Validation", False, "No super admin token available")

        success, response = self.make_request('GET', 'employees', token=self.super_admin_token)
        
        if not success:
            return self.log_test("Employee Data Structure Validation", False, f"Failed to fetch employees: {response.get('detail', 'Unknown error')}")

        if not isinstance(response, list):
            return self.log_test("Employee Data Structure Validation", False, f"Expected list but got {type(response)}")

        if len(response) == 0:
            return self.log_test("Employee Data Structure Validation", True, "No employees to validate (empty database)")

        # Validate structure of first employee
        first_employee = response[0]
        
        # Expected fields based on UserResponse model
        expected_fields = {
            'id': str,
            'email': str,
            'full_name': str,
            'role': str,
            'is_super_admin': bool,
            'permissions': dict,
            'is_active': bool,
            'created_at': str
        }
        
        optional_fields = ['employee_id', 'branch', 'position', 'department']
        
        validation_results = []
        
        # Check required fields
        for field, expected_type in expected_fields.items():
            if field not in first_employee:
                validation_results.append(f"Missing required field: {field}")
            elif not isinstance(first_employee[field], expected_type):
                validation_results.append(f"Field {field} has wrong type: expected {expected_type.__name__}, got {type(first_employee[field]).__name__}")
        
        # Check permissions structure
        if 'permissions' in first_employee and isinstance(first_employee['permissions'], dict):
            permissions = first_employee['permissions']
            expected_permission_keys = ['hris_access', 'payroll_access']
            for perm_key in expected_permission_keys:
                if perm_key not in permissions:
                    validation_results.append(f"Missing permission key: {perm_key}")
                elif not isinstance(permissions[perm_key], bool):
                    validation_results.append(f"Permission {perm_key} should be boolean, got {type(permissions[perm_key]).__name__}")
        
        if validation_results:
            message = f"Data structure validation failed: {'; '.join(validation_results)}"
            success = False
        else:
            message = f"Data structure validation passed for {len(response)} employees. Sample: {first_employee.get('full_name')} ({first_employee.get('email')})"
            success = True
        
        return self.log_test("Employee Data Structure Validation", success, message, {
            "employee_count": len(response),
            "sample_employee": first_employee,
            "validation_errors": validation_results
        })

    def test_backend_error_analysis(self):
        """Analyze backend errors and response patterns"""
        print("\n🔍 Backend Error Analysis")
        print("-" * 50)
        
        # Test various scenarios to identify potential issues
        test_scenarios = [
            {
                "name": "No Authentication",
                "method": "GET",
                "endpoint": "employees",
                "token": None,
                "expected_status": 403
            },
            {
                "name": "Invalid Token",
                "method": "GET", 
                "endpoint": "employees",
                "token": "invalid.jwt.token",
                "expected_status": 401
            },
            {
                "name": "Super Admin Access",
                "method": "GET",
                "endpoint": "employees", 
                "token": self.super_admin_token,
                "expected_status": 200
            },
            {
                "name": "Regular Admin Access",
                "method": "GET",
                "endpoint": "employees",
                "token": self.regular_admin_token,
                "expected_status": 200
            }
        ]
        
        analysis_results = []
        
        for scenario in test_scenarios:
            success, response = self.make_request(
                scenario["method"],
                scenario["endpoint"],
                token=scenario["token"],
                expected_status=scenario["expected_status"]
            )
            
            analysis_results.append({
                "scenario": scenario["name"],
                "expected_status": scenario["expected_status"],
                "actual_status": response.get("status_code", "N/A") if isinstance(response, dict) else 200,
                "success": success,
                "response": response
            })
            
            status_match = "✓" if success else "❌"
            actual_status = response.get("status_code", "N/A") if isinstance(response, dict) else 200
            print(f"  {status_match} {scenario['name']}: Expected {scenario['expected_status']}, Got {actual_status}")
        
        # Analyze patterns
        successful_scenarios = [r for r in analysis_results if r["success"]]
        failed_scenarios = [r for r in analysis_results if not r["success"]]
        
        if len(failed_scenarios) == 0:
            message = f"All {len(analysis_results)} error analysis scenarios passed correctly"
            success = True
        else:
            failed_names = [s["scenario"] for s in failed_scenarios]
            message = f"{len(failed_scenarios)}/{len(analysis_results)} scenarios failed: {', '.join(failed_names)}"
            success = False
        
        return self.log_test("Backend Error Analysis", success, message, analysis_results)

    def run_deployed_employee_endpoint_tests(self):
        """Run all deployed employee endpoint tests"""
        print("🌐 Starting Deployed Employee Endpoint Tests")
        print("=" * 70)
        print(f"Testing deployed version: {self.base_url}")
        
        print("\n🔐 Phase 1: Authentication Testing")
        print("-" * 50)
        self.test_super_admin_authentication()
        self.test_regular_admin_authentication()
        
        print("\n👥 Phase 2: Employee Endpoint Testing")
        print("-" * 50)
        self.test_deployed_employee_endpoint_super_admin()
        self.test_deployed_employee_endpoint_regular_admin()
        
        print("\n🔒 Phase 3: Permission Analysis")
        print("-" * 50)
        self.test_permission_enforcement_analysis()
        
        print("\n💾 Phase 4: Database & Infrastructure")
        print("-" * 50)
        self.test_database_connection_verification()
        
        print("\n📋 Phase 5: Data Structure Validation")
        print("-" * 50)
        self.test_employee_data_structure_validation()
        
        print("\n🔍 Phase 6: Error Analysis")
        print("-" * 50)
        self.test_backend_error_analysis()
        
        print("=" * 70)
        print(f"🏁 Deployed Employee Endpoint Tests Complete: {self.tests_passed}/{self.tests_run} passed")
        
        if self.tests_passed == self.tests_run:
            print("✅ All deployed employee endpoint tests PASSED!")
        else:
            print(f"❌ {self.tests_run - self.tests_passed} deployed employee endpoint tests FAILED!")
            
        return self.tests_passed == self.tests_run

if __name__ == "__main__":
    tester = DeployedEmployeeEndpointTester()
    success = tester.run_deployed_employee_endpoint_tests()
    sys.exit(0 if success else 1)