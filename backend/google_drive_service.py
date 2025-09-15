import os
import io
import json
import logging
from typing import Optional, Dict, Any
from google.oauth2 import service_account
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaIoBaseUpload
from datetime import datetime

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class GoogleDriveService:
    def __init__(self):
        self.service = None
        self.folder_id = os.getenv('GOOGLE_DRIVE_FOLDER_ID', '1EWVVjQqcvJ1LVwPoYLIDSHAw9128PR-t')
        logger.info(f"Google Drive service initialized with folder ID: {self.folder_id}")
        self._initialize_service()
    
    def _initialize_service(self):
        """Initialize Google Drive service with service account credentials."""
        try:
            credentials_path = os.getenv('GOOGLE_CREDENTIALS_PATH', '/app/backend/service-account-key.json')
            
            # Check if credentials file exists
            if not os.path.exists(credentials_path):
                logger.warning(f"Google credentials file not found at {credentials_path}")
                logger.warning("Photo upload will be disabled until credentials are configured")
                return
            
            # Define required scopes
            scopes = [
                'https://www.googleapis.com/auth/drive.file',
                'https://www.googleapis.com/auth/drive.metadata'
            ]
            
            # Load service account credentials
            credentials = service_account.Credentials.from_service_account_file(
                credentials_path, scopes=scopes
            )
            
            # Build Google Drive service
            self.service = build('drive', 'v3', credentials=credentials)
            logger.info("Google Drive service initialized successfully")
            
        except Exception as e:
            logger.error(f"Failed to initialize Google Drive service: {str(e)}")
            self.service = None
    
    def is_available(self) -> bool:
        """Check if Google Drive service is available."""
        return self.service is not None
    
    async def upload_attendance_photo(
        self, 
        photo_data: bytes, 
        filename: str, 
        employee_id: str, 
        timestamp: str,
        attendance_type: str
    ) -> Optional[Dict[str, Any]]:
        """Upload attendance photo to Google Drive."""
        if not self.is_available():
            logger.warning("Google Drive service not available, skipping photo upload")
            return None
        
        try:
            # Create file metadata
            file_metadata = {
                'name': filename,
                'parents': [self.folder_id],
                'description': f'Attendance photo for employee {employee_id} - {attendance_type} at {timestamp}'
            }
            
            # Create media upload object
            file_stream = io.BytesIO(photo_data)
            media = MediaIoBaseUpload(
                file_stream,
                mimetype='image/jpeg',
                resumable=True
            )
            
            # Upload file to Google Drive
            uploaded_file = self.service.files().create(
                body=file_metadata,
                media_body=media,
                fields='id,name,webViewLink'
            ).execute()
            
            # Set file permissions for public access
            permission_result = self._set_file_permissions(uploaded_file['id'])
            
            result = {
                'file_id': uploaded_file['id'],
                'filename': uploaded_file['name'],
                'shareable_url': permission_result.get('shareable_url', ''),
                'web_view_link': uploaded_file.get('webViewLink', ''),
                'size': len(photo_data)
            }
            
            logger.info(f"Successfully uploaded photo {filename} to Google Drive")
            return result
            
        except HttpError as error:
            logger.error(f"Google Drive API error: {error}")
            return None
        except Exception as e:
            logger.error(f"Photo upload failed: {str(e)}")
            return None
    
    def _set_file_permissions(self, file_id: str) -> Dict[str, str]:
        """Configure file permissions to generate shareable URL."""
        try:
            # Create permission for anyone with the link
            permission = {
                'role': 'reader',
                'type': 'anyone'
            }
            
            # Apply permission to file
            self.service.permissions().create(
                fileId=file_id,
                body=permission,
                fields='id'
            ).execute()
            
            # Get file information with shareable link
            file_info = self.service.files().get(
                fileId=file_id,
                fields='webViewLink,webContentLink'
            ).execute()
            
            return {
                'shareable_url': file_info.get('webViewLink', ''),
                'download_url': file_info.get('webContentLink', '')
            }
            
        except HttpError as error:
            logger.error(f"Permission configuration failed: {str(error)}")
            return {'shareable_url': '', 'download_url': ''}
    
    async def create_date_folder(self, date: datetime) -> Optional[str]:
        """Create or get folder structure based on date (YYYY/MM/DD)."""
        if not self.is_available():
            return self.folder_id
        
        try:
            # Create year folder
            year_folder = await self._get_or_create_folder(
                str(date.year), 
                self.folder_id
            )
            
            # Create month folder
            month_folder = await self._get_or_create_folder(
                f"{date.month:02d}-{date.strftime('%B')}", 
                year_folder
            )
            
            # Create day folder
            day_folder = await self._get_or_create_folder(
                f"{date.day:02d}", 
                month_folder
            )
            
            return day_folder
            
        except Exception as e:
            logger.error(f"Failed to create date folder: {str(e)}")
            return self.folder_id
    
    async def _get_or_create_folder(self, folder_name: str, parent_id: str) -> str:
        """Get existing folder or create new one."""
        try:
            # Check if folder already exists
            existing_folder = self._find_existing_folder(folder_name, parent_id)
            if existing_folder:
                return existing_folder
            
            # Create new folder
            folder_metadata = {
                'name': folder_name,
                'mimeType': 'application/vnd.google-apps.folder',
                'parents': [parent_id]
            }
            
            folder = self.service.files().create(
                body=folder_metadata,
                fields='id,name'
            ).execute()
            
            logger.info(f"Created folder {folder_name} in Google Drive")
            return folder['id']
            
        except Exception as e:
            logger.error(f"Folder creation failed: {str(e)}")
            return parent_id
    
    def _find_existing_folder(self, folder_name: str, parent_id: str) -> Optional[str]:
        """Find existing folder by name and parent."""
        try:
            query = f"name='{folder_name}' and mimeType='application/vnd.google-apps.folder' and '{parent_id}' in parents and trashed=false"
            
            results = self.service.files().list(
                q=query,
                fields='files(id,name)'
            ).execute()
            
            folders = results.get('files', [])
            return folders[0]['id'] if folders else None
            
        except Exception:
            return None

# Create global instance
google_drive_service = GoogleDriveService()