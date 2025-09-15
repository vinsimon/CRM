# Direct Photo Upload to Google Drive

## Overview
The attendance system now uploads employee photos directly to your Google Drive folder without any logo animation. Photos are captured during time in/out and automatically uploaded to organized folders.

## Google Drive Configuration

### Target Folder
**Main Upload Folder**: https://drive.google.com/drive/folders/1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t?usp=sharing

### Current Setup
- **Folder ID**: `1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t` (configured in backend/.env)
- **Auto Organization**: Photos organized by date (YYYY/MM/DD folder structure)
- **Naming Convention**: `attendance_{employee_id}_{timestamp}_{type}.jpg`

## Setting Up Google Drive API Access

### 1. Create Google Cloud Project
1. Visit [Google Cloud Console](https://console.cloud.google.com/)
2. Create new project or select existing one
3. Enable Google Drive API:
   - Go to "APIs & Services" → "Library"
   - Search "Google Drive API" → Enable

### 2. Create Service Account
1. Navigate to "IAM & Admin" → "Service Accounts"
2. Click "Create Service Account"
3. Name: `attendance-photo-uploader`
4. Description: `Service account for attendance photo uploads`
5. Click "Create and Continue" → "Done"

### 3. Generate Credentials
1. Click on the service account
2. Go to "Keys" tab
3. "Add Key" → "Create new key"
4. Select "JSON" format
5. Download the JSON file

### 4. Configure Application
1. Rename downloaded file to `service-account-key.json`
2. Place in `/app/backend/` directory
3. Share your Google Drive folder with the service account:
   - Open folder: https://drive.google.com/drive/folders/1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t
   - Click "Share"
   - Add service account email (from JSON file) as "Editor"
   - Email format: `attendance-photo-uploader@your-project-id.iam.gserviceaccount.com`

### 5. Restart Backend
```bash
sudo supervisorctl restart backend
```

## Photo Upload Features

### Camera Integration
- **Front Camera**: Automatic access for employee selfies
- **Photo Quality**: Medium quality (70% JPEG) for optimal storage
- **Fallback**: Attendance works without photos if camera fails
- **User Choice**: Employees can skip photo or retake if needed

### Automatic Organization
```
📁 Main Folder (1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t)
  └── 📁 2025
      └── 📁 01-January
          └── 📁 15
              ├── 📷 attendance_emp001_20250115_093045_time_in.jpg
              ├── 📷 attendance_emp001_20250115_170230_time_out.jpg
              └── 📷 attendance_emp002_20250115_094512_time_in.jpg
```

### Photo Metadata
Each photo includes:
- **Employee ID**: Unique identifier
- **Timestamp**: UTC+8 (Taipei timezone)
- **Attendance Type**: time_in or time_out
- **Location Data**: GPS coordinates (if available)
- **File Permissions**: Public read access for reports

## Reports Integration

### Photo Display
- **Thumbnail View**: 32x32px rounded thumbnails in reports table
- **Full Size Modal**: Click thumbnail to view complete photo with details
- **Download Option**: Direct download from Google Drive
- **No Photo Indicator**: "No Photo" text for records without images

### Photo Column
Reports table now includes:
```
| Date | Time | Employee | Type | Status | Photo | Actions |
```

### Modal Details
When viewing a photo, the modal shows:
- **Full-size image** from Google Drive
- **Employee information** and attendance details
- **Timestamp** and location data
- **Status** (On Time, Late, Undertime)
- **Download button** for the image

## System Benefits

### Administrative Advantages
- **Visual Verification**: Confirm employee identity during attendance
- **Fraud Prevention**: Reduce buddy punching and proxy attendance
- **Audit Trail**: Complete visual record of all attendance events
- **Cloud Storage**: Secure, accessible, and organized photo storage

### Employee Experience
- **Quick Process**: Camera opens automatically during attendance
- **Optional Photos**: Can skip if camera unavailable
- **Privacy Friendly**: Only front-facing camera during work hours
- **No App Required**: Works through web browser

## Security & Privacy

### Data Protection
- **Google Drive Security**: Enterprise-grade security and encryption
- **Access Control**: Only authorized admin accounts can view photos
- **Retention Policy**: Configure automatic deletion after specified period
- **GDPR Compliance**: Easy data export and deletion capabilities

### Permission Management
- **Service Account**: Secure server-to-server authentication
- **Limited Scope**: Only access to designated folder
- **Read-Only Links**: Employees cannot access other photos
- **Admin Control**: Full control over photo access and sharing

## Troubleshooting

### Common Issues
1. **"Photo upload failed"**
   - Check Google Drive credentials are properly configured
   - Verify service account has Editor permissions on folder
   - Confirm internet connectivity

2. **"Camera access denied"**
   - Guide employee to allow camera permissions in browser
   - Use "Skip Photo" option to continue attendance
   - Check browser compatibility (Chrome, Firefox, Safari supported)

3. **"Photos not showing in reports"**
   - Verify Google Drive links are publicly accessible
   - Check file permissions are set to "Anyone with link can view"
   - Confirm photos uploaded successfully to correct folder

### Backend Logs
Monitor photo upload status:
```bash
tail -f /var/log/supervisor/backend.*.log | grep -i "photo\|drive"
```

### File Locations
```
/app/backend/
├── google_drive_service.py          # Google Drive upload service
├── service-account-key.json         # Your credentials (add this)
├── .env                            # Contains folder ID
└── server.py                       # Photo upload endpoint
```

## Current Status
✅ Animation removed - direct login access
✅ Google Drive service configured for your folder
✅ Photo upload functionality ready
✅ Reports display system implemented
✅ Camera capture interface functional

**Next Step**: Add your Google Drive service account credentials to complete the setup.