from fastapi import FastAPI, APIRouter, Depends, HTTPException, status, File, UploadFile, Form
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import aiosmtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
# Location handling will be done on frontend
import json
from local_photo_service import local_photo_service

# Timezone Configuration for UTC+8 (Taipei)
TAIPEI_TZ = timezone(timedelta(hours=8))

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
SECRET_KEY = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 480  # 8 hours instead of 30 minutes

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Email Configuration
SMTP_HOST = os.environ.get('SMTP_HOST', '')
SMTP_PORT = int(os.environ.get('SMTP_PORT', 465))
SMTP_USERNAME = os.environ.get('SMTP_USERNAME', '')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
SMTP_FROM_EMAIL = os.environ.get('SMTP_FROM_EMAIL', '')
SMTP_FROM_NAME = os.environ.get('SMTP_FROM_NAME', 'iSource Suites System')

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Database Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: str
    password_hash: str
    full_name: str
    role: str  # "admin", "employee", or "super_admin"
    is_super_admin: bool = False  # New field for super admin privileges
    permissions: dict = Field(default_factory=lambda: {
        "hris_access": True,
        "payroll_access": True
    })  # New permissions field for tab access control
    employee_id: Optional[str] = None
    branch: Optional[str] = None
    position: Optional[str] = None  
    department: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))

class UserCreate(BaseModel):
    email: str
    password: str
    full_name: str
    role: str = "employee"
    is_super_admin: bool = False
    permissions: dict = Field(default_factory=lambda: {
        "hris_access": True,
        "payroll_access": True
    })
    employee_id: Optional[str] = None
    branch: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None

class UserUpdate(BaseModel):
    email: Optional[str] = None
    password: Optional[str] = None  # Optional for updates
    full_name: Optional[str] = None
    role: Optional[str] = None
    is_super_admin: Optional[bool] = None
    permissions: Optional[dict] = None
    employee_id: Optional[str] = None
    branch: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    is_super_admin: bool
    permissions: dict
    employee_id: Optional[str] = None
    branch: Optional[str] = None
    position: Optional[str] = None
    department: Optional[str] = None
    is_active: bool
    created_at: datetime

class AttendanceRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    type: str  # "time_in" or "time_out"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))
    location: Optional[dict] = None  # {"latitude": float, "longitude": float, "address": str}
    comment: Optional[str] = None  # Field comment for employees
    status: Optional[str] = None  # "on_time", "late", "undertime", "no_schedule"
    status_message: Optional[str] = None  # Detailed status message
    photo_url: Optional[str] = None  # Google Drive shareable URL for attendance photo
    
class AttendanceCreate(BaseModel):
    type: str
    location: Optional[dict] = None
    comment: Optional[str] = None

class AttendanceResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    type: str
    timestamp: datetime
    location: Optional[dict] = None
    comment: Optional[str] = None
    status: Optional[str] = None
    status_message: Optional[str] = None
    photo_url: Optional[str] = None

class Schedule(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_name: str
    schedule_data: dict  # {"Monday": {"start_time": "09:00", "end_time": "17:00", "enabled": True}, ...}
    created_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))
    is_active: bool = True

class ScheduleCreate(BaseModel):
    user_id: str
    schedule_data: dict  # Day-wise schedule configuration

class ScheduleResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    schedule_data: dict
    created_at: datetime
    is_active: bool

# Branch Schedule Models
class BranchSchedule(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    branch_name: str
    start_time: str  # Format: "HH:MM" (24-hour format)
    end_time: str    # Format: "HH:MM" (24-hour format)
    created_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))
    is_active: bool = True

class BranchScheduleCreate(BaseModel):
    branch_name: str
    start_time: str
    end_time: str

class BranchScheduleUpdate(BaseModel):
    start_time: str
    end_time: str

class BranchScheduleResponse(BaseModel):
    id: str
    branch_name: str
    start_time: str
    end_time: str
    created_at: datetime
    updated_at: datetime
    is_active: bool

# Payroll Models
class PayrollEmployee(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    employee_id: str  # Reference to HRIS employee
    full_name: str
    email: str
    branch: str
    position: str
    department: str
    salary: float
    is_minimum_wage: bool = False
    tax_enabled: bool = True  # Tax enabled by default, disabled when minimum wage is enabled
    leave_credits: int = 0
    allowances: dict = Field(default_factory=lambda: {
        "mf": 0.0,
        "gas_allowance": 0.0,
        "load_allowance": 0.0,
        "housing_allowance": 0.0
    })
    deductions: dict = Field(default_factory=lambda: {
        "sss": False,
        "phic": False,
        "hdmf": False
    })
    status: str = "active"  # active, inactive
    created_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))

class PayrollEmployeeCreate(BaseModel):
    employee_id: str
    salary: float
    is_minimum_wage: bool = False
    tax_enabled: bool = True  # Tax enabled by default
    leave_credits: int = 0
    allowances: dict = Field(default_factory=lambda: {
        "mf": 0.0,
        "gas_allowance": 0.0,
        "load_allowance": 0.0,
        "housing_allowance": 0.0
    })
    deductions: dict = Field(default_factory=lambda: {
        "sss": False,
        "phic": False,
        "hdmf": False
    })

class PayrollEmployeeUpdate(BaseModel):
    salary: Optional[float] = None
    is_minimum_wage: Optional[bool] = None
    tax_enabled: Optional[bool] = None
    leave_credits: Optional[int] = None
    allowances: Optional[dict] = None
    deductions: Optional[dict] = None
    status: Optional[str] = None

class PayrollEmployeeResponse(BaseModel):
    id: str
    employee_id: str
    full_name: str
    email: str
    branch: str
    position: str
    department: str
    salary: float
    is_minimum_wage: bool
    tax_enabled: bool
    leave_credits: int
    allowances: dict
    deductions: dict
    status: str
    created_at: datetime
    updated_at: datetime

class PayslipItem(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    payroll_employee_id: str
    item_type: str  # "income" or "deduction"
    segment: str  # "mf" or "payroll"
    description: str
    amount: float
    created_at: datetime = Field(default_factory=lambda: datetime.now(TAIPEI_TZ))

class PayslipItemCreate(BaseModel):
    payroll_employee_id: str
    item_type: str
    segment: str
    description: str
    amount: float

class PayslipItemResponse(BaseModel):
    id: str
    payroll_employee_id: str
    item_type: str
    segment: str
    description: str
    amount: float
    created_at: datetime

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

# Authentication functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)  # Use the configured expiration time
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def send_password_reset_email(to_email: str, reset_token: str):
    """Send password reset email with reset link"""
    try:
        # Create the reset link (you might want to use your actual frontend URL)
        reset_link = f"http://localhost:3000/reset-password?token={reset_token}"
        
        # Create email content
        subject = "Password Reset Request - iSource Suites"
        
        html_content = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <title>Password Reset Request</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
            <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h1 style="color: #4F46E5;">iSource Suites</h1>
                </div>
                
                <h2>Password Reset Request</h2>
                
                <p>Hello,</p>
                
                <p>We received a request to reset your password for your iSource Suites account. If you made this request, please click the link below to set a new password:</p>
                
                <div style="text-align: center; margin: 30px 0;">
                    <a href="{reset_link}" 
                       style="background-color: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 5px; display: inline-block;">
                        Reset Password
                    </a>
                </div>
                
                <p>This link will expire in 1 hour for your security.</p>
                
                <p>If you didn't request a password reset, please ignore this email. Your password will remain unchanged.</p>
                
                <hr style="border: none; border-top: 1px solid #ddd; margin: 30px 0;">
                
                <p style="font-size: 12px; color: #666;">
                    This is an automated message from iSource Suites System. Please do not reply to this email.
                </p>
            </div>
        </body>
        </html>
        """
        
        # Create message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = subject
        msg['From'] = f"{SMTP_FROM_NAME} <{SMTP_FROM_EMAIL}>"
        msg['To'] = to_email
        
        # Add HTML content
        html_part = MIMEText(html_content, 'html')
        msg.attach(html_part)
        
        # Send email
        await aiosmtplib.send(
            msg,
            hostname=SMTP_HOST,
            port=SMTP_PORT,
            use_tls=True,
            username=SMTP_USERNAME,
            password=SMTP_PASSWORD,
        )
        
        logging.info(f"Password reset email sent successfully to {to_email}")
        return True
        
    except Exception as e:
        logging.error(f"Failed to send password reset email to {to_email}: {str(e)}")
        return False

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"email": email})
    if user is None:
        raise credentials_exception
    
    # Handle migration for existing users without is_super_admin field
    if 'is_super_admin' not in user:
        user['is_super_admin'] = False
        # Update the database record to include the field
        await db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"is_super_admin": False}}
        )
    
    # Handle migration for existing users without permissions field
    if 'permissions' not in user:
        user['permissions'] = {"hris_access": True, "payroll_access": True}
        # Update the database record to include the field
        await db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"permissions": {"hris_access": True, "payroll_access": True}}}
        )
    
    return User(**user)

async def get_admin_user(current_user: User = Depends(get_current_user)):
    if current_user.role != "admin" and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user

async def get_super_admin_user(current_user: User = Depends(get_current_user)):
    if not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Super admin access required"
        )
    return current_user

async def get_hris_admin_user(current_user: User = Depends(get_current_user)):
    """Dependency to check for HRIS access permissions"""
    if current_user.role != "admin" and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    
    # Super admin always has access
    if current_user.is_super_admin:
        return current_user
    
    # Regular admin must have HRIS access permission
    if not current_user.permissions.get('hris_access', False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HRIS access permission required"
        )
    
    return current_user

async def get_payroll_admin_user(current_user: User = Depends(get_current_user)):
    """Dependency to check for Payroll access permissions"""
    if current_user.role != "admin" and not current_user.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    
    # Super admin always has access
    if current_user.is_super_admin:
        return current_user
    
    # Regular admin must have Payroll access permission
    if not current_user.permissions.get('payroll_access', False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Payroll access permission required"
        )
    
    return current_user

# Authentication endpoints
@api_router.post("/auth/login", response_model=TokenResponse)
async def login(login_data: LoginRequest):
    user_doc = await db.users.find_one({"email": login_data.email})
    if not user_doc or not verify_password(login_data.password, user_doc["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    user = User(**user_doc)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Inactive user"
        )
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.email}, expires_delta=access_token_expires
    )
    
    # Handle migration for existing users without is_super_admin field
    if 'is_super_admin' not in user_doc:
        user_doc['is_super_admin'] = False
        # Update the database record to include the field
        await db.users.update_one(
            {"_id": user_doc["_id"]},
            {"$set": {"is_super_admin": False}}
        )
    
    # Handle migration for existing users without permissions field
    if 'permissions' not in user_doc:
        user_doc['permissions'] = {"hris_access": True, "payroll_access": True}
        # Update the database record to include the field
        await db.users.update_one(
            {"_id": user_doc["_id"]},
            {"$set": {"permissions": {"hris_access": True, "payroll_access": True}}}
        )
    
    user_response = UserResponse(**user_doc)
    return {"access_token": access_token, "token_type": "bearer", "user": user_response}

# Forgot Password endpoint
@api_router.post("/auth/forgot-password")
async def forgot_password(reset_data: dict):
    email = reset_data.get("email")
    new_password = reset_data.get("new_password")
    
    if not email:
        raise HTTPException(status_code=400, detail="Email is required")
    
    if not new_password:
        # First step: Check if email exists
        user_doc = await db.users.find_one({"email": email})
        if not user_doc:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Email not found in our records"
            )
        return {"message": "Email found. Please provide your new password.", "email_exists": True}
    
    # Second step: Reset password directly
    if len(new_password) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 6 characters long"
        )
    
    # Check if user exists
    user_doc = await db.users.find_one({"email": email})
    if not user_doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Email not found in our records"
        )
    
    # Hash the new password
    hashed_password = get_password_hash(new_password)
    
    # Update user password directly
    result = await db.users.update_one(
        {"email": email},
        {"$set": {"password_hash": hashed_password}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    logging.info(f"Password reset successful for {email}")
    return {"message": "Password reset successful! You can now login with your new password."}

@api_router.get("/auth/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return UserResponse(**current_user.dict())

# Employee management endpoints (HRIS Admin only)
@api_router.post("/employees", response_model=UserResponse)
async def create_employee(user_data: UserCreate, admin_user: User = Depends(get_hris_admin_user)):
    # Check if email already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Hash password and create user
    hashed_password = get_password_hash(user_data.password)
    user_dict = user_data.dict()
    user_dict["password_hash"] = hashed_password
    del user_dict["password"]
    
    user_obj = User(**user_dict)
    user_doc = user_obj.dict()
    
    await db.users.insert_one(user_doc)
    return UserResponse(**user_doc)

@api_router.get("/employees", response_model=List[UserResponse])
async def get_employees(admin_user: User = Depends(get_hris_admin_user)):
    employees = await db.users.find({"role": "employee"}).to_list(None)
    return [UserResponse(**emp) for emp in employees]

@api_router.get("/admins", response_model=List[UserResponse])
async def get_admins(super_admin_user: User = Depends(get_super_admin_user)):
    admins = await db.users.find({"$or": [{"role": "admin"}, {"is_super_admin": True}]}).to_list(None)
    
    # Handle migration for existing admins without is_super_admin field
    for admin in admins:
        if 'is_super_admin' not in admin:
            admin['is_super_admin'] = False
            # Update the database record to include the field
            await db.users.update_one(
                {"_id": admin["_id"]},
                {"$set": {"is_super_admin": False}}
            )
        
        # Handle migration for existing admins without permissions field
        if 'permissions' not in admin:
            admin['permissions'] = {"hris_access": True, "payroll_access": True}
            # Update the database record to include the field
            await db.users.update_one(
                {"_id": admin["_id"]},
                {"$set": {"permissions": {"hris_access": True, "payroll_access": True}}}
            )
    
    return [UserResponse(**admin) for admin in admins]

@api_router.post("/admins", response_model=UserResponse)
async def create_admin(user_data: UserCreate, super_admin_user: User = Depends(get_super_admin_user)):
    # Check if email already exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
    
    # Create admin user
    user_dict = user_data.dict()
    user_dict["role"] = "admin"  # Force admin role
    user_dict["password_hash"] = get_password_hash(user_data.password)
    del user_dict["password"]
    
    user = User(**user_dict)
    user_doc = user.dict()
    
    await db.users.insert_one(user_doc)
    return UserResponse(**user_doc)

@api_router.put("/admins/{admin_id}", response_model=UserResponse)
async def update_admin(admin_id: str, user_data: UserUpdate, super_admin_user: User = Depends(get_super_admin_user)):
    update_dict = user_data.dict(exclude_unset=True)
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    if "password" in update_dict:
        update_dict["password_hash"] = get_password_hash(update_dict["password"])
        del update_dict["password"]
    
    result = await db.users.update_one(
        {"id": admin_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Admin not found")
    
    updated_user = await db.users.find_one({"id": admin_id})
    return UserResponse(**updated_user)

@api_router.put("/admins/{admin_id}/permissions", response_model=UserResponse)
async def update_admin_permissions(admin_id: str, permissions: dict, super_admin_user: User = Depends(get_super_admin_user)):
    """Update admin permissions for tab access control"""
    # Validate permissions structure
    valid_permissions = ["hris_access", "payroll_access"]
    for key in permissions:
        if key not in valid_permissions:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid permission key: {key}. Valid keys: {valid_permissions}"
            )
    
    # Find the admin to update
    admin = await db.users.find_one({"id": admin_id})
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    
    # Prevent modifying super admin permissions
    if admin.get("is_super_admin", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot modify super admin permissions"
        )
    
    # Update permissions
    result = await db.users.update_one(
        {"id": admin_id},
        {"$set": {"permissions": permissions}}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Admin not found")
    
    updated_admin = await db.users.find_one({"id": admin_id})
    return UserResponse(**updated_admin)

@api_router.delete("/admins/{admin_id}")
async def delete_admin(admin_id: str, super_admin_user: User = Depends(get_super_admin_user)):
    # Prevent deleting super admin
    admin_to_delete = await db.users.find_one({"id": admin_id})
    if admin_to_delete and admin_to_delete.get("is_super_admin", False):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete super admin account"
        )
    
    result = await db.users.delete_one({"id": admin_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Admin not found"
        )
    return {"message": "Admin deleted successfully"}

@api_router.put("/employees/{employee_id}", response_model=UserResponse)
async def update_employee(employee_id: str, user_data: UserUpdate, admin_user: User = Depends(get_hris_admin_user)):
    update_dict = user_data.dict(exclude_unset=True)  # Only include fields that were actually set
    
    # Handle password update if provided
    if "password" in update_dict and update_dict["password"]:
        update_dict["password_hash"] = get_password_hash(update_dict["password"])
        del update_dict["password"]
    elif "password" in update_dict:
        # Remove password field if it's empty/None
        del update_dict["password"]
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.users.update_one(
        {"id": employee_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Employee not found")
    
    updated_user = await db.users.find_one({"id": employee_id})
    return UserResponse(**updated_user)

@api_router.delete("/employees/{employee_id}")
async def delete_employee(employee_id: str, admin_user: User = Depends(get_hris_admin_user)):
    result = await db.users.delete_one({"id": employee_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee not found"
        )
    return {"message": "Employee deleted successfully"}

# Helper functions for Late/Undertime calculation
async def calculate_attendance_status(user_id: str, attendance_type: str, attendance_time: datetime):
    """
    Calculate if attendance is Late or Undertime based on branch schedule
    New Rules:
    - Late: Time in after schedule time until 1 hour from schedule start time
    - Undertime: Time out 30 minutes before scheduled end time
    - No tagging in the middle of these rules
    Returns: dict with status info
    """
    # Get user's branch
    user_doc = await db.users.find_one({"id": user_id})
    if not user_doc or not user_doc.get("branch"):
        return {"status": "no_schedule", "message": "No branch assigned"}
    
    # Get branch schedule
    branch_schedule = await db.branch_schedules.find_one({
        "branch_name": user_doc["branch"], 
        "is_active": True
    })
    
    if not branch_schedule:
        return {"status": "no_schedule", "message": "No schedule for branch"}
    
    from datetime import datetime, time, timedelta
    
    # Parse schedule times
    start_time_str = branch_schedule["start_time"]  # e.g., "09:00"
    end_time_str = branch_schedule["end_time"]      # e.g., "17:00"
    
    start_hour, start_minute = map(int, start_time_str.split(":"))
    end_hour, end_minute = map(int, end_time_str.split(":"))
    
    # Create time objects for comparison
    schedule_start = time(start_hour, start_minute)
    schedule_end = time(end_hour, end_minute)
    
    # Get attendance time (convert to Taipei timezone if needed)
    if isinstance(attendance_time, str):
        attendance_time = datetime.fromisoformat(attendance_time.replace('Z', '+00:00'))
    
    # Convert to Taipei time if it's UTC
    if attendance_time.tzinfo is None:
        attendance_time = attendance_time.replace(tzinfo=timezone.utc)
    attendance_time_taipei = attendance_time.astimezone(TAIPEI_TZ)
    
    attendance_time_only = attendance_time_taipei.time()
    
    if attendance_type == "time_in":
        # New logic for late tagging
        # Tag "late" from schedule start time until 1 hour after start time
        
        # Calculate 1 hour after start time
        start_datetime = datetime.combine(datetime.today(), schedule_start)
        one_hour_after_start = (start_datetime + timedelta(hours=1)).time()
        
        # Check if attendance is after schedule start time
        if attendance_time_only > schedule_start:
            # Check if within the 1-hour late window
            if attendance_time_only <= one_hour_after_start:
                return {
                    "status": "late", 
                    "message": f"Late by {_calculate_time_difference(schedule_start, attendance_time_only)}",
                    "schedule_time": start_time_str,
                    "actual_time": attendance_time_only.strftime("%H:%M")
                }
            else:
                # After 1-hour window, no tagging (as per user requirement)
                return {
                    "status": "on_time", 
                    "message": "No tagging - outside late window",
                    "schedule_time": start_time_str,
                    "actual_time": attendance_time_only.strftime("%H:%M")
                }
        else:
            # On time or early
            return {
                "status": "on_time", 
                "message": "On time",
                "schedule_time": start_time_str,
                "actual_time": attendance_time_only.strftime("%H:%M")
            }
    
    elif attendance_type == "time_out":
        # New logic for undertime tagging
        # Tag "undertime" 30 minutes before scheduled end time
        
        # Calculate 30 minutes before end time
        end_datetime = datetime.combine(datetime.today(), schedule_end)
        thirty_minutes_before_end = (end_datetime - timedelta(minutes=30)).time()
        
        # Check if attendance is before the 30-minute window
        if attendance_time_only < thirty_minutes_before_end:
            return {
                "status": "undertime", 
                "message": f"Undertime by {_calculate_time_difference(attendance_time_only, schedule_end)}",
                "schedule_time": end_time_str,
                "actual_time": attendance_time_only.strftime("%H:%M")
            }
        else:
            # Within 30 minutes of end time or after, no tagging
            return {
                "status": "on_time", 
                "message": "On time",
                "schedule_time": end_time_str,
                "actual_time": attendance_time_only.strftime("%H:%M")
            }
    
    return {"status": "unknown", "message": "Unknown attendance type"}

def _calculate_time_difference(time1, time2):
    """Calculate time difference in minutes and return as string"""
    from datetime import datetime, timedelta
    
    # Convert time objects to datetime for calculation
    base_date = datetime.now().date()
    dt1 = datetime.combine(base_date, time1)
    dt2 = datetime.combine(base_date, time2)
    
    # Handle case where time2 is next day
    if dt2 < dt1:
        dt2 += timedelta(days=1)
    
    diff = dt2 - dt1
    minutes = int(diff.total_seconds() / 60)
    
    if minutes < 60:
        return f"{minutes} minutes"
    else:
        hours = minutes // 60
        remaining_minutes = minutes % 60
        if remaining_minutes == 0:
            return f"{hours} hour{'s' if hours > 1 else ''}"
        else:
            return f"{hours} hour{'s' if hours > 1 else ''} {remaining_minutes} minute{'s' if remaining_minutes > 1 else ''}"

# Attendance endpoints
@api_router.post("/attendance", response_model=AttendanceResponse)
async def create_attendance(
    type: str = Form(...),
    location: str = Form(None),
    comment: str = Form(None),
    photo: UploadFile = File(None),
    current_user: User = Depends(get_current_user)
):
    try:
        # Parse location data if provided
        location_data = None
        if location:
            try:
                location_data = json.loads(location)
            except json.JSONDecodeError:
                pass
        
        # Explicitly set timestamp in Taipei timezone
        attendance_timestamp = datetime.now(TAIPEI_TZ)
        
        # Initialize attendance data
        attendance_dict = {
            "user_id": current_user.id,
            "user_name": current_user.full_name,
            "type": type,
            "timestamp": attendance_timestamp,
            "location": location_data,
            "comment": comment if comment and comment.strip() else None,
            "photo_url": None
        }
        
        # Calculate late/undertime status
        status_info = await calculate_attendance_status(
            current_user.id, 
            type, 
            attendance_timestamp
        )
        attendance_dict["status"] = status_info.get("status")
        attendance_dict["status_message"] = status_info.get("message")
        
        # Handle photo upload if provided
        if photo and photo.filename:
            try:
                # Read photo data
                photo_data = await photo.read()
                
                # Generate filename
                timestamp_str = attendance_timestamp.strftime("%Y%m%d_%H%M%S")
                filename = f"attendance_{current_user.employee_id or current_user.id}_{timestamp_str}_{type}.jpg"
                
                # Upload to Local Storage
                upload_result = await local_photo_service.upload_attendance_photo(
                    photo_data=photo_data,
                    filename=filename,
                    employee_id=current_user.employee_id or current_user.id,
                    timestamp=attendance_timestamp.isoformat(),
                    attendance_type=type
                )
                
                if upload_result:
                    attendance_dict["photo_url"] = upload_result.get("photo_url")
                    logging.info(f"Photo uploaded successfully for {current_user.full_name}: {upload_result.get('filename')}")
                else:
                    logging.warning(f"Photo upload failed for {current_user.full_name}")
                    
            except Exception as e:
                logging.error(f"Photo upload error for {current_user.full_name}: {str(e)}")
                # Continue with attendance creation even if photo upload fails
        
        # Create attendance record
        attendance_obj = AttendanceRecord(**attendance_dict)
        attendance_doc = attendance_obj.dict()
        
        await db.attendance.insert_one(attendance_doc)
        
        # Log successful attendance creation
        photo_status = "with photo" if attendance_dict.get("photo_url") else "without photo"
        logging.info(f"Attendance created for {current_user.full_name}: {type} {photo_status}")
        
        return AttendanceResponse(**attendance_doc)
        
    except Exception as e:
        logging.error(f"Attendance creation failed for {current_user.full_name}: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create attendance record: {str(e)}"
        )

@api_router.get("/attendance", response_model=List[AttendanceResponse])
async def get_attendance(
    current_user: User = Depends(get_current_user),
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    name: Optional[str] = None,
    branch: Optional[str] = None
):
    # Build the query filter
    query_filter = {}
    
    if current_user.role != "admin":
        # Employee can only see their own records
        query_filter["user_id"] = current_user.id
    
    # Add date filtering if provided
    if start_date and end_date:
        # Convert date strings to datetime range
        start_datetime = datetime.fromisoformat(f"{start_date}T00:00:00").replace(tzinfo=TAIPEI_TZ)
        end_datetime = datetime.fromisoformat(f"{end_date}T23:59:59").replace(tzinfo=TAIPEI_TZ)
        
        query_filter["timestamp"] = {
            "$gte": start_datetime,
            "$lte": end_datetime
        }
    
    # Add name filtering if provided
    if name:
        query_filter["user_name"] = {"$regex": name, "$options": "i"}
    
    # Add branch filtering if provided (assuming branch is stored in user data)
    if branch and branch != "all":
        # For branch filtering, we need to join with user data
        # For now, we'll filter by branch in the application layer
        pass
    
    attendance_records = await db.attendance.find(query_filter).sort("timestamp", -1).to_list(None)
    
    # Filter by branch in application layer if needed
    if branch and branch != "all":
        # Get user data to filter by branch
        user_ids = list(set(record["user_id"] for record in attendance_records))
        if user_ids:
            users = await db.users.find({"id": {"$in": user_ids}}).to_list(None)
            user_branches = {user["id"]: user.get("branch", "") for user in users}
            attendance_records = [
                record for record in attendance_records 
                if user_branches.get(record["user_id"], "").lower() == branch.lower()
            ]
    
    return [AttendanceResponse(**record) for record in attendance_records]

@api_router.put("/attendance/{attendance_id}", response_model=AttendanceResponse)
async def update_attendance(attendance_id: str, attendance_data: AttendanceCreate, admin_user: User = Depends(get_admin_user)):
    # Find the attendance record
    existing_record = await db.attendance.find_one({"id": attendance_id})
    if not existing_record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    
    # Update the record with new data
    update_dict = attendance_data.dict()
    update_dict["user_name"] = existing_record["user_name"]  # Keep original user name
    update_dict["user_id"] = existing_record["user_id"]  # Keep original user ID
    
    result = await db.attendance.update_one(
        {"id": attendance_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    
    updated_record = await db.attendance.find_one({"id": attendance_id})
    return AttendanceResponse(**updated_record)

@api_router.delete("/attendance/{attendance_id}")
async def delete_attendance(attendance_id: str, admin_user: User = Depends(get_admin_user)):
    result = await db.attendance.delete_one({"id": attendance_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Attendance record not found"
        )
    return {"message": "Attendance record deleted successfully"}

@api_router.get("/attendance/user/{user_id}", response_model=List[AttendanceResponse])
async def get_user_attendance(user_id: str, admin_user: User = Depends(get_admin_user)):
    attendance_records = await db.attendance.find({"user_id": user_id}).sort("timestamp", -1).to_list(None)
    return [AttendanceResponse(**record) for record in attendance_records]

@api_router.get("/attendance/today")
async def get_today_attendance(current_user: User = Depends(get_current_user)):
    # Use Taipei timezone for "today" calculations with custom day boundaries
    now_taipei = datetime.now(TAIPEI_TZ)
    # Day starts at 00:01 AM (00:01:00)
    today_start = now_taipei.replace(hour=0, minute=1, second=0, microsecond=0)
    # Day ends at 11:59 PM (23:59:00)
    today_end = now_taipei.replace(hour=23, minute=59, second=0, microsecond=0)
    
    if current_user.role == "admin":
        # Admin gets summary of all employees
        attendance_records = await db.attendance.find({
            "timestamp": {"$gte": today_start, "$lte": today_end}
        }).to_list(None)
    else:
        # Employee gets their own records
        attendance_records = await db.attendance.find({
            "user_id": current_user.id,
            "timestamp": {"$gte": today_start, "$lte": today_end}
        }).to_list(None)
    
    return {"records": [AttendanceResponse(**record) for record in attendance_records]}

# Dashboard stats (Admin only)
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(admin_user: User = Depends(get_admin_user)):
    total_employees = await db.users.count_documents({"role": "employee", "is_active": True})
    
    # Use Taipei timezone for "today" calculations with custom day boundaries
    now_taipei = datetime.now(TAIPEI_TZ)
    # Day starts at 00:01 AM (00:01:00)
    today_start = now_taipei.replace(hour=0, minute=1, second=0, microsecond=0)
    # Day ends at 11:59 PM (23:59:00)
    today_end = now_taipei.replace(hour=23, minute=59, second=0, microsecond=0)
    
    # Get all active employee IDs to filter attendance records
    active_employees = await db.users.find(
        {"role": "employee", "is_active": True}, 
        {"id": 1}
    ).to_list(1000)
    active_employee_ids = set(emp["id"] for emp in active_employees)
    
    # Get all attendance records for today
    today_attendance = await db.attendance.find({
        "timestamp": {"$gte": today_start, "$lte": today_end}
    }).to_list(None)
    
    # Count unique employees who have clocked in today (only active employees)
    employees_with_time_in = set()
    employees_with_time_out = set()
    
    for record in today_attendance:
        # Only count attendance for active employees
        if record["user_id"] in active_employee_ids:
            if record["type"] == "time_in":
                employees_with_time_in.add(record["user_id"])
            elif record["type"] == "time_out":
                employees_with_time_out.add(record["user_id"])
    
    present_today = len(employees_with_time_in)
    absent_today = max(0, total_employees - present_today)  # Ensure non-negative
    
    # Calculate employees still in office (those who clocked in but haven't clocked out yet)
    employees_still_in = len(employees_with_time_in - employees_with_time_out)
    
    # Additional stats for better insights (only count records from active employees)
    total_time_ins = len([r for r in today_attendance if r["type"] == "time_in" and r["user_id"] in active_employee_ids])
    total_time_outs = len([r for r in today_attendance if r["type"] == "time_out" and r["user_id"] in active_employee_ids])
    
    # Count Late and Undertime occurrences (only for active employees)
    late_today = len([r for r in today_attendance if r.get("status") == "late" and r["user_id"] in active_employee_ids])
    undertime_today = len([r for r in today_attendance if r.get("status") == "undertime" and r["user_id"] in active_employee_ids])
    
    return {
        "total_employees": total_employees,
        "present_today": present_today,
        "absent_today": absent_today,
        "late_today": late_today,
        "undertime_today": undertime_today,
        "attendance_rate": round((present_today / total_employees) * 100, 1) if total_employees > 0 else 0,
        "total_time_ins_today": total_time_ins,
        "total_time_outs_today": total_time_outs,
        "employees_still_in": employees_still_in
    }

# Branch Schedule endpoints
@api_router.post("/schedules", response_model=BranchScheduleResponse)
async def create_branch_schedule(schedule_data: BranchScheduleCreate, admin_user: User = Depends(get_admin_user)):
    # Check if branch schedule already exists
    existing = await db.branch_schedules.find_one({"branch_name": schedule_data.branch_name, "is_active": True})
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Schedule for branch '{schedule_data.branch_name}' already exists"
        )
    
    # Validate time format
    try:
        from datetime import datetime
        datetime.strptime(schedule_data.start_time, "%H:%M")
        datetime.strptime(schedule_data.end_time, "%H:%M")
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid time format. Use HH:MM format (24-hour)"
        )
    
    schedule_obj = BranchSchedule(**schedule_data.dict())
    schedule_doc = schedule_obj.dict()
    
    await db.branch_schedules.insert_one(schedule_doc)
    return BranchScheduleResponse(**schedule_doc)

@api_router.get("/schedules", response_model=List[BranchScheduleResponse])
async def get_branch_schedules(admin_user: User = Depends(get_admin_user)):
    schedules = await db.branch_schedules.find({"is_active": True}).to_list(None)
    return [BranchScheduleResponse(**schedule) for schedule in schedules]

@api_router.get("/schedules/my-branch", response_model=BranchScheduleResponse)
async def get_my_branch_schedule(current_user: User = Depends(get_current_user)):
    # Get user's branch from users collection
    user_doc = await db.users.find_one({"id": current_user.id})
    if not user_doc or not user_doc.get("branch"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No branch assigned to user"
        )
    
    schedule = await db.branch_schedules.find_one({"branch_name": user_doc["branch"], "is_active": True})
    if not schedule:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No schedule found for your branch"
        )
    return BranchScheduleResponse(**schedule)

@api_router.put("/schedules/{schedule_id}", response_model=BranchScheduleResponse)
async def update_branch_schedule(schedule_id: str, schedule_data: BranchScheduleUpdate, admin_user: User = Depends(get_admin_user)):
    # Validate time format
    try:
        from datetime import datetime
        datetime.strptime(schedule_data.start_time, "%H:%M")
        datetime.strptime(schedule_data.end_time, "%H:%M")
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid time format. Use HH:MM format (24-hour)"
        )
    
    update_dict = schedule_data.dict()
    update_dict["updated_at"] = datetime.now(TAIPEI_TZ)
    
    result = await db.branch_schedules.update_one(
        {"id": schedule_id, "is_active": True},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch schedule not found"
        )
    
    updated_schedule = await db.branch_schedules.find_one({"id": schedule_id})
    return BranchScheduleResponse(**updated_schedule)

@api_router.delete("/schedules/{schedule_id}")
async def delete_branch_schedule(schedule_id: str, admin_user: User = Depends(get_admin_user)):
    result = await db.branch_schedules.update_one(
        {"id": schedule_id},
        {"$set": {"is_active": False, "updated_at": datetime.now(TAIPEI_TZ)}}
    )
    if result.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Branch schedule not found"
        )
    return {"message": "Branch schedule deleted successfully"}

# Photo serving endpoint
@api_router.get("/photos/{year}/{month}/{day}/{filename}")
async def serve_photo(year: str, month: str, day: str, filename: str):
    """Serve uploaded photos directly"""
    try:
        photo_path = os.path.join("/app/uploads/photos", year, month, day, filename)
        
        if not os.path.exists(photo_path):
            raise HTTPException(status_code=404, detail="Photo not found")
        
        return FileResponse(
            path=photo_path,
            media_type="image/jpeg",
            headers={"Cache-Control": "public, max-age=3600"}  # Cache for 1 hour
        )
    except HTTPException:
        # Re-raise HTTP exceptions (like 404) without modification
        raise
    except Exception as e:
        logging.error(f"Error serving photo: {str(e)}")
        raise HTTPException(status_code=500, detail="Error serving photo")

# Photo stats endpoint for admin
@api_router.get("/photos/stats")
async def get_photo_stats(admin_user: User = Depends(get_admin_user)):
    """Get photo storage statistics"""
    try:
        from local_photo_service import local_photo_service
        stats = local_photo_service.get_photo_stats()
        return stats
    except Exception as e:
        logging.error(f"Error getting photo stats: {str(e)}")
        return {"error": str(e)}

# Payroll System API Endpoints

# Helper functions for payroll calculations
def calculate_daily_rate(salary: float, formula_type: str) -> float:
    """
    Calculate daily rate based on user-specified formulas
    - Formula '313': (Salary × 12) / 313
    - Formula '261': (Salary × 12) / 261
    """
    if formula_type == "313":
        return (salary * 12) / 313
    elif formula_type == "261":
        return (salary * 12) / 261
    else:
        raise ValueError(f"Invalid formula type: {formula_type}")

def calculate_per_minute_deduction(salary: float) -> float:
    """
    Calculate per-minute deduction for late/undertime
    Formula: salary / 8 / 60 (salary per 8 hours per 60 minutes)
    """
    return salary / 8 / 60

def calculate_sss_deduction(gross_salary: float) -> float:
    """
    Calculate SSS deduction based on salary brackets (Employee share)
    
    Args:
        gross_salary: Monthly gross salary amount
    
    Returns:
        SSS deduction amount (employee share)
    """
    # SSS Brackets for 2025 (Employee Share)
    if gross_salary < 5250:
        return 250.0
    elif gross_salary < 5750:
        return 275.0
    elif gross_salary < 6250:
        return 300.0
    elif gross_salary < 6750:
        return 325.0
    elif gross_salary < 7250:
        return 350.0
    elif gross_salary < 7750:
        return 375.0
    elif gross_salary < 8250:
        return 400.0
    elif gross_salary < 8750:
        return 425.0
    elif gross_salary < 9250:
        return 450.0
    elif gross_salary < 9750:
        return 475.0
    elif gross_salary < 10250:
        return 500.0
    elif gross_salary < 10750:
        return 525.0
    elif gross_salary < 11250:
        return 550.0
    elif gross_salary < 11750:
        return 575.0
    elif gross_salary < 12250:
        return 600.0
    elif gross_salary < 12750:
        return 625.0
    elif gross_salary < 13250:
        return 650.0
    elif gross_salary < 13750:
        return 675.0
    elif gross_salary < 14250:
        return 700.0
    elif gross_salary < 14750:
        return 725.0
    elif gross_salary < 15250:
        return 750.0
    elif gross_salary < 15750:
        return 775.0
    elif gross_salary < 16250:
        return 800.0
    elif gross_salary < 16750:
        return 825.0
    elif gross_salary < 17250:
        return 850.0
    elif gross_salary < 17750:
        return 875.0
    elif gross_salary < 18250:
        return 900.0
    elif gross_salary < 18750:
        return 925.0
    elif gross_salary < 19250:
        return 950.0
    elif gross_salary < 19750:
        return 975.0
    elif gross_salary < 20250:
        return 1000.0
    elif gross_salary < 20750:
        return 1025.0
    elif gross_salary < 21250:
        return 1050.0
    elif gross_salary < 21750:
        return 1075.0
    elif gross_salary < 22250:
        return 1100.0
    elif gross_salary < 22750:
        return 1125.0
    elif gross_salary < 23250:
        return 1150.0
    elif gross_salary < 23750:
        return 1175.0
    elif gross_salary < 24250:
        return 1200.0
    elif gross_salary < 24750:
        return 1225.0
    elif gross_salary < 25250:
        return 1250.0
    elif gross_salary < 25750:
        return 1275.0
    elif gross_salary < 26250:
        return 1300.0
    elif gross_salary < 26750:
        return 1325.0
    elif gross_salary < 27250:
        return 1350.0
    elif gross_salary < 27750:
        return 1375.0
    elif gross_salary < 28250:
        return 1400.0
    elif gross_salary < 28750:
        return 1425.0
    elif gross_salary < 29250:
        return 1450.0
    elif gross_salary < 29750:
        return 1475.0
    elif gross_salary < 30250:
        return 1500.0
    elif gross_salary < 30750:
        return 1525.0
    elif gross_salary < 31250:
        return 1550.0
    elif gross_salary < 31750:
        return 1575.0
    elif gross_salary < 32250:
        return 1600.0
    elif gross_salary < 32750:
        return 1625.0
    elif gross_salary < 33250:
        return 1650.0
    elif gross_salary < 33750:
        return 1675.0
    elif gross_salary < 34250:
        return 1700.0
    elif gross_salary < 34750:
        return 1725.0
    else:  # 34750 and above
        return 1750.0


def calculate_monthly_tax(net_salary: float, tax_enabled: bool = True) -> float:
    """
    Calculate monthly withholding tax based on BIR tax brackets (effective January 1, 2023)
    
    Args:
        net_salary: Monthly net salary amount
        tax_enabled: Whether tax calculation is enabled
    
    Returns:
        Monthly tax deduction amount
    """
    if not tax_enabled or net_salary <= 20833:
        return 0.0
    
    if net_salary <= 33332:
        # 20,834 - 33,332: (amount - 20,833) × 15%
        return (net_salary - 20833) * 0.15
    
    elif net_salary <= 66666:
        # 33,333 - 66,666: (amount - 33,333) × 20% + 1,875
        return (net_salary - 33333) * 0.20 + 1875
    
    elif net_salary <= 166666:
        # 66,667 - 166,666: (amount - 66,667) × 25% + 8,541.80
        return (net_salary - 66667) * 0.25 + 8541.80
    
    elif net_salary <= 666666:
        # 166,667 - 666,666: (amount - 166,667) × 30% + 33,541.80
        return (net_salary - 166667) * 0.30 + 33541.80
    
    else:
        # 666,667 and above: (amount - 666,667) × 35% + 183,541.80
        return (net_salary - 666667) * 0.35 + 183541.80


def calculate_payroll_summary(payroll_employee: dict, working_days: int = 22, present_days: int = 22) -> dict:
    """
    Calculate comprehensive payroll summary including tax deductions
    
    Args:
        payroll_employee: PayrollEmployee document
        working_days: Total working days in the month
        present_days: Actual present days
    
    Returns:
        Dictionary with payroll calculations
    """
    basic_salary = payroll_employee.get('salary', 0)
    allowances = payroll_employee.get('allowances', {})
    deductions_config = payroll_employee.get('deductions', {})
    is_minimum_wage = payroll_employee.get('is_minimum_wage', False)
    tax_enabled = payroll_employee.get('tax_enabled', True) and not is_minimum_wage
    
    # Calculate gross salary
    total_allowances = sum([
        allowances.get('mf', 0),
        allowances.get('gas_allowance', 0),
        allowances.get('load_allowance', 0),
        allowances.get('housing_allowance', 0)
    ])
    
    # Prorate salary based on attendance
    if working_days > 0:
        prorated_salary = (basic_salary / working_days) * present_days
    else:
        prorated_salary = basic_salary
    
    gross_pay = prorated_salary + total_allowances
    
    # Calculate mandatory deductions
    mandatory_deductions = 0
    deduction_breakdown = {}
    
    # SSS deduction (example calculation - adjust as needed)
    if deductions_config.get('sss', False):
        sss_deduction = gross_pay * 0.045  # 4.5% employee share
        mandatory_deductions += sss_deduction
        deduction_breakdown['sss'] = sss_deduction
    
    # PhilHealth deduction: (salary × 5%) ÷ 2
    if deductions_config.get('phic', False):
        philhealth_deduction = (gross_pay * 0.05) / 2  # 5% total, employee pays half
        mandatory_deductions += philhealth_deduction
        deduction_breakdown['philhealth'] = philhealth_deduction
    
    # HDMF (Pag-IBIG) deduction: Fixed rate ₱200
    if deductions_config.get('hdmf', False):
        hdmf_deduction = 200.0  # Fixed rate
        mandatory_deductions += hdmf_deduction
        deduction_breakdown['hdmf'] = hdmf_deduction
    
    # Calculate net salary before tax
    net_before_tax = gross_pay - mandatory_deductions
    
    # Calculate tax
    monthly_tax = calculate_monthly_tax(net_before_tax, tax_enabled)
    
    # Final net salary
    net_salary = net_before_tax - monthly_tax
    
    return {
        'basic_salary': basic_salary,
        'prorated_salary': prorated_salary,
        'total_allowances': total_allowances,
        'gross_pay': gross_pay,
        'mandatory_deductions': mandatory_deductions,
        'deduction_breakdown': deduction_breakdown,
        'net_before_tax': net_before_tax,
        'monthly_tax': monthly_tax,
        'net_salary': net_salary,
        'working_days': working_days,
        'present_days': present_days,
        'tax_enabled': tax_enabled,
        'is_minimum_wage': is_minimum_wage
    }

@api_router.post("/payroll/employees", response_model=PayrollEmployeeResponse)
async def create_payroll_employee(payroll_data: PayrollEmployeeCreate, admin_user: User = Depends(get_payroll_admin_user)):
    """Create a new payroll employee from existing HRIS employee"""
    # Check if HRIS employee exists
    hris_employee = await db.users.find_one({"id": payroll_data.employee_id, "role": "employee"})
    if not hris_employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="HRIS employee not found"
        )
    
    # Check if payroll employee already exists
    existing_payroll = await db.payroll_employees.find_one({"employee_id": payroll_data.employee_id})
    if existing_payroll:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Employee already registered in payroll system"
        )
    
    # Create payroll employee with HRIS data
    payroll_dict = payroll_data.dict()
    payroll_dict.update({
        "full_name": hris_employee["full_name"],
        "email": hris_employee["email"],
        "branch": hris_employee.get("branch", ""),
        "position": hris_employee.get("position", ""),
        "department": hris_employee.get("department", "")
    })
    
    payroll_employee = PayrollEmployee(**payroll_dict)
    payroll_doc = payroll_employee.dict()
    
    await db.payroll_employees.insert_one(payroll_doc)
    return PayrollEmployeeResponse(**payroll_doc)

@api_router.get("/payroll/employees", response_model=List[PayrollEmployeeResponse])
async def get_payroll_employees(admin_user: User = Depends(get_payroll_admin_user)):
    """Get all payroll employees"""
    payroll_employees = await db.payroll_employees.find().sort("full_name", 1).to_list(None)
    return [PayrollEmployeeResponse(**emp) for emp in payroll_employees]

@api_router.get("/payroll/employees/{employee_id}", response_model=PayrollEmployeeResponse)
async def get_payroll_employee(employee_id: str, admin_user: User = Depends(get_payroll_admin_user)):
    """Get a specific payroll employee"""
    payroll_employee = await db.payroll_employees.find_one({"id": employee_id})
    if not payroll_employee:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll employee not found"
        )
    return PayrollEmployeeResponse(**payroll_employee)

@api_router.put("/payroll/employees/{employee_id}", response_model=PayrollEmployeeResponse)
async def update_payroll_employee(employee_id: str, payroll_data: PayrollEmployeeUpdate, admin_user: User = Depends(get_payroll_admin_user)):
    """Update payroll employee information"""
    update_dict = payroll_data.dict(exclude_unset=True)
    
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    # Add updated timestamp
    update_dict["updated_at"] = datetime.now(TAIPEI_TZ)
    
    result = await db.payroll_employees.update_one(
        {"id": employee_id},
        {"$set": update_dict}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Payroll employee not found")
    
    updated_employee = await db.payroll_employees.find_one({"id": employee_id})
    return PayrollEmployeeResponse(**updated_employee)

@api_router.delete("/payroll/employees/{employee_id}")
async def delete_payroll_employee(employee_id: str, admin_user: User = Depends(get_payroll_admin_user)):
    """Delete payroll employee"""
    result = await db.payroll_employees.delete_one({"id": employee_id})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payroll employee not found"
        )
    return {"message": "Payroll employee deleted successfully"}

@api_router.get("/payroll/dashboard/stats")
async def get_payroll_dashboard_stats(admin_user: User = Depends(get_payroll_admin_user)):
    """Get payroll dashboard statistics"""
    # Total payroll employees
    total_payroll_employees = await db.payroll_employees.count_documents({"status": "active"})
    
    # Active employees (those with active status)
    active_employees = await db.payroll_employees.count_documents({"status": "active"})
    
    # Minimum wage employees
    minimum_wage_employees = await db.payroll_employees.count_documents({
        "status": "active",
        "is_minimum_wage": True
    })
    
    # Above minimum wage employees
    above_minimum_wage_employees = await db.payroll_employees.count_documents({
        "status": "active",
        "is_minimum_wage": False
    })
    
    # Calculate total monthly payroll (sum of all salaries)
    pipeline = [
        {"$match": {"status": "active"}},
        {"$group": {"_id": None, "total_monthly_payroll": {"$sum": "$salary"}}}
    ]
    result = await db.payroll_employees.aggregate(pipeline).to_list(1)
    total_monthly_payroll = result[0]["total_monthly_payroll"] if result else 0
    
    # Average salary
    average_salary = total_monthly_payroll / total_payroll_employees if total_payroll_employees > 0 else 0
    
    return {
        "total_payroll_employees": total_payroll_employees,
        "active_employees": active_employees,
        "minimum_wage_employees": minimum_wage_employees,
        "above_minimum_wage_employees": above_minimum_wage_employees,
        "total_monthly_payroll": round(total_monthly_payroll, 2),
        "average_salary": round(average_salary, 2)
    }

@api_router.post("/payroll/calculate-deductions")
async def calculate_employee_deductions(request_data: dict, admin_user: User = Depends(get_admin_user)):
    """
    Calculate late/undertime deductions for an employee based on attendance
    Request format: {
        "employee_id": "payroll_employee_id",
        "start_date": "YYYY-MM-DD",
        "end_date": "YYYY-MM-DD",
        "late_minutes": 120,
        "undertime_minutes": 90
    }
    """
    employee_id = request_data.get("employee_id")
    late_minutes = request_data.get("late_minutes", 0)
    undertime_minutes = request_data.get("undertime_minutes", 0)
    
    if not employee_id:
        raise HTTPException(status_code=400, detail="Employee ID is required")
    
    # Get payroll employee
    payroll_employee = await db.payroll_employees.find_one({"id": employee_id})
    if not payroll_employee:
        raise HTTPException(status_code=404, detail="Payroll employee not found")
    
    # Calculate per-minute deduction
    per_minute_deduction = calculate_per_minute_deduction(payroll_employee["salary"])
    
    # Calculate total deductions
    late_deduction = late_minutes * per_minute_deduction
    undertime_deduction = undertime_minutes * per_minute_deduction
    total_deduction = late_deduction + undertime_deduction
    
    return {
        "employee_name": payroll_employee["full_name"],
        "salary": payroll_employee["salary"],
        "per_minute_deduction": round(per_minute_deduction, 4),
        "late_minutes": late_minutes,
        "undertime_minutes": undertime_minutes,
        "late_deduction": round(late_deduction, 2),
        "undertime_deduction": round(undertime_deduction, 2),
        "total_deduction": round(total_deduction, 2),
        "net_salary_after_deductions": round(payroll_employee["salary"] - total_deduction, 2)
    }

@api_router.post("/payroll/calculate-daily-rate")
async def calculate_employee_daily_rate(request_data: dict, admin_user: User = Depends(get_admin_user)):
    """
    Calculate daily rate for an employee using specified formulas
    Request format: {
        "employee_id": "payroll_employee_id",
        "formula_type": "313" or "261"
    }
    """
    employee_id = request_data.get("employee_id")
    formula_type = request_data.get("formula_type", "313")
    
    if not employee_id:
        raise HTTPException(status_code=400, detail="Employee ID is required")
    
    if formula_type not in ["313", "261"]:
        raise HTTPException(status_code=400, detail="Formula type must be '313' or '261'")
    
    # Get payroll employee
    payroll_employee = await db.payroll_employees.find_one({"id": employee_id})
    if not payroll_employee:
        raise HTTPException(status_code=404, detail="Payroll employee not found")
    
    # Calculate daily rate
    daily_rate = calculate_daily_rate(payroll_employee["salary"], formula_type)
    
    return {
        "employee_name": payroll_employee["full_name"],
        "monthly_salary": payroll_employee["salary"],
        "formula_type": formula_type,
        "formula_description": f"(Salary × 12) / {formula_type}",
        "annual_salary": payroll_employee["salary"] * 12,
        "daily_rate": round(daily_rate, 2)
    }

@api_router.post("/payroll/payslips", response_model=PayslipItemResponse)
async def create_payslip_item(payslip_data: PayslipItemCreate, admin_user: User = Depends(get_admin_user)):
    """Create a payslip item (income or deduction)"""
    # Verify payroll employee exists
    payroll_employee = await db.payroll_employees.find_one({"id": payslip_data.payroll_employee_id})
    if not payroll_employee:
        raise HTTPException(status_code=404, detail="Payroll employee not found")
    
    payslip_item = PayslipItem(**payslip_data.dict())
    payslip_doc = payslip_item.dict()
    
    await db.payslip_items.insert_one(payslip_doc)
    return PayslipItemResponse(**payslip_doc)

@api_router.get("/payroll/payslips/{payroll_employee_id}", response_model=List[PayslipItemResponse])
async def get_payslip_items(payroll_employee_id: str, admin_user: User = Depends(get_admin_user)):
    """Get all payslip items for a payroll employee"""
    payslip_items = await db.payslip_items.find({"payroll_employee_id": payroll_employee_id}).sort("created_at", -1).to_list(None)
    return [PayslipItemResponse(**item) for item in payslip_items]

@api_router.delete("/payroll/payslips/{payslip_item_id}")
async def delete_payslip_item(payslip_item_id: str, admin_user: User = Depends(get_admin_user)):
    """Delete a payslip item"""
    result = await db.payslip_items.delete_one({"id": payslip_item_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Payslip item not found")
    return {"message": "Payslip item deleted successfully"}

# Initialize admin user if not exists
@api_router.post("/init/admin")
async def init_admin():
    existing_admin = await db.users.find_one({"role": "admin"})
    if existing_admin:
        return {"message": "Admin already exists"}
    
    admin_data = {
        "email": "admin@company.com",
        "password_hash": get_password_hash("admin123"),
        "full_name": "System Administrator",
        "role": "admin",
        "is_super_admin": False,
        "is_active": True
    }
    
    admin_obj = User(**admin_data)
    await db.users.insert_one(admin_obj.dict())
    
    return {"message": "Admin user created", "email": "admin@company.com", "password": "admin123"}

@api_router.post("/init/super-admin")
async def init_super_admin():
    # Check if super admin already exists
    existing_super_admin = await db.users.find_one({"is_super_admin": True})
    if existing_super_admin:
        return {"message": "Super admin already exists"}
    
    # Check if user with super admin email exists but is not super admin
    existing_user = await db.users.find_one({"email": "vinsimon23@gmail.com"})
    if existing_user:
        # Update existing user to be super admin
        await db.users.update_one(
            {"email": "vinsimon23@gmail.com"},
            {"$set": {
                "is_super_admin": True,
                "role": "admin",
                "full_name": "Super Administrator"
            }}
        )
        return {"message": "Existing user updated to super admin", "email": "vinsimon23@gmail.com"}
    
    # Create new super admin user
    super_admin_data = {
        "email": "vinsimon23@gmail.com",
        "password_hash": get_password_hash("rEdzErO23"),
        "full_name": "Super Administrator",
        "role": "admin",
        "is_super_admin": True,
        "is_active": True
    }
    
    super_admin_obj = User(**super_admin_data)
    await db.users.insert_one(super_admin_obj.dict())
    
    return {"message": "Super admin user created", "email": "vinsimon23@gmail.com"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded photos as static files
app.mount("/uploads", StaticFiles(directory="/app/uploads"), name="uploads")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def create_demo_accounts():
    """Create demo admin, super admin, and employee accounts if they don't exist"""
    try:
        # Check if super admin exists
        super_admin_exists = await db.users.find_one({"is_super_admin": True})
        if not super_admin_exists:
            # Check if user with super admin email exists but is not super admin
            existing_user = await db.users.find_one({"email": "vinsimon23@gmail.com"})
            if existing_user:
                # Update existing user to be super admin
                await db.users.update_one(
                    {"email": "vinsimon23@gmail.com"},
                    {"$set": {
                        "is_super_admin": True,
                        "role": "admin",
                        "full_name": "Super Administrator"
                    }}
                )
                logger.info("Existing user updated to super admin: vinsimon23@gmail.com")
            else:
                # Create new super admin user
                super_admin_user = User(
                    email="vinsimon23@gmail.com",
                    password_hash=get_password_hash("rEdzErO23"),
                    full_name="Super Administrator",
                    role="admin",
                    is_super_admin=True
                )
                await db.users.insert_one(super_admin_user.dict())
                logger.info("Super admin account created: vinsimon23@gmail.com")
        
        # Check if admin exists
        admin_exists = await db.users.find_one({"email": "admin@company.com"})
        if not admin_exists:
            admin_user = User(
                email="admin@company.com",
                password_hash=get_password_hash("admin123"),
                full_name="Demo Administrator",
                role="admin",
                is_super_admin=False
            )
            await db.users.insert_one(admin_user.dict())
            logger.info("Demo admin account created: admin@company.com / admin123")
        
        # Check if employee exists
        employee_exists = await db.users.find_one({"email": "employee@company.com"})
        if not employee_exists:
            employee_user = User(
                email="employee@company.com",
                password_hash=get_password_hash("employee123"),
                full_name="Demo Employee",
                role="employee",
                is_super_admin=False
            )
            await db.users.insert_one(employee_user.dict())
            logger.info("Demo employee account created: employee@company.com / employee123")
            
    except Exception as e:
        logger.error(f"Error creating demo accounts: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()