# Google Drive Setup Instructions

## Overview
The attendance system now supports camera functionality with automatic photo uploads to Google Drive. Photos are stored with organized folder structure and shareable URLs are saved in the database for display in reports.

## Setup Instructions

### 1. Create Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Google Drive API:
   - Navigate to "APIs & Services" > "Library"
   - Search for "Google Drive API"
   - Click "Enable"

### 2. Create Service Account
1. Go to "IAM & Admin" > "Service Accounts"
2. Click "Create Service Account"
3. Fill in service account details:
   - Name: `attendance-system-drive`
   - Description: `Service account for attendance photo uploads`
4. Grant permissions (optional for this step)
5. Click "Done"

### 3. Generate Credentials
1. Click on the created service account
2. Go to "Keys" tab
3. Click "Add Key" > "Create new key"
4. Select "JSON" format
5. Download the JSON file

### 4. Configure Application
1. Rename the downloaded JSON file to `service-account-key.json`
2. Place it in `/app/backend/` directory
3. Update the Google Drive folder permissions:
   - Open your Google Drive folder: https://drive.google.com/drive/folders/1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t
   - Right-click > "Share"
   - Add the service account email (from the JSON file) as "Editor"
   - The email format: `attendance-system-drive@your-project-id.iam.gserviceaccount.com`

### 5. Restart Backend
```bash
sudo supervisorctl restart backend
```

## Features

### Camera Functionality
- **Front Camera Access**: Automatically requests front camera for employee photos
- **Medium Quality**: Optimized image quality for storage efficiency
- **Graceful Fallback**: Attendance works with or without photos
- **Visual Guide**: Circle overlay helps employees position correctly

### Photo Storage
- **Organized Structure**: Photos stored in YYYY/MM/DD folder structure
- **Secure Access**: Public read-only links generated automatically
- **Thumbnail Display**: Small thumbnails in reports table
- **Full View Modal**: Click thumbnails to view full-size photos with details

### Late/Undertime Filters
- **Status Filter**: Filter by "On Time", "Late", "Undertime", "No Schedule"
- **Dashboard Stats**: Shows Late Today and Undertime Today counts
- **Automatic Calculation**: Based on branch schedules with 1-minute grace period

## Troubleshooting

### Common Issues
1. **"No camera found"**: Check browser permissions and device camera
2. **"Camera permission denied"**: Allow camera access in browser settings
3. **"Photo upload failed"**: Check Google Drive credentials and folder permissions
4. **Photos not showing**: Verify shareable links are generated correctly

### Logs
Check backend logs for Google Drive related messages:
```bash
tail -f /var/log/supervisor/backend.*.log | grep -i "drive\|photo"
```

## Security Notes
- Service account credentials should never be committed to version control
- Use environment variables in production
- Regularly rotate service account keys
- Monitor Google Drive API usage quotas