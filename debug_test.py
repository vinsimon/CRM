import requests
import json
from datetime import datetime

# Setup
base_url = "https://chronostaff-1.preview.emergentagent.com"
api_url = f"{base_url}/api"

# Login as admin
login_data = {"email": "admin@company.com", "password": "admin123"}
response = requests.post(f"{api_url}/auth/login", json=login_data)
admin_token = response.json()['access_token']
print("✅ Admin login successful")

# Create test employee
timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
employee_email = f"debug.test.employee.{timestamp}@company.com"
employee_data = {
    "email": employee_email,
    "password": "password123",
    "full_name": "Debug Test Employee",
    "role": "employee",
    "employee_id": f"DEBUG{timestamp}",
    "branch": "Main Office",
    "position": "Test Engineer",
    "department": "QA"
}

response = requests.post(f"{api_url}/employees", json=employee_data, headers={'Authorization': f'Bearer {admin_token}'})
print(f"✅ Employee created: {response.status_code}")

# Login as employee
emp_login_data = {"email": employee_email, "password": "password123"}
response = requests.post(f"{api_url}/auth/login", json=emp_login_data)
employee_token = response.json()['access_token']
print("✅ Employee login successful")

# Test 1: Attendance without photo using multipart form
print("\n--- Test 1: Attendance without photo (multipart form) ---")
form_data = {
    'type': 'time_in',
    'location': json.dumps({
        "latitude": 14.5995,
        "longitude": 120.9842,
        "address": "Manila, Philippines"
    }),
    'comment': 'Testing without photo'
}

response = requests.post(
    f"{api_url}/attendance", 
    data=form_data, 
    headers={'Authorization': f'Bearer {employee_token}'}, 
    files={}
)
print(f"Status: {response.status_code}")
print(f"Response: {response.text[:200]}")

# Test 2: Attendance with invalid file
print("\n--- Test 2: Attendance with invalid file ---")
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

response = requests.post(
    f"{api_url}/attendance", 
    data=form_data_invalid, 
    headers={'Authorization': f'Bearer {employee_token}'}, 
    files=files_invalid
)
print(f"Status: {response.status_code}")
print(f"Response: {response.text[:200]}")