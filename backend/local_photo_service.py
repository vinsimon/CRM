import os
import logging
from typing import Optional, Dict, Any
from datetime import datetime
import uuid

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class LocalPhotoService:
    def __init__(self):
        self.base_upload_dir = '/app/uploads/photos'
        self.base_url = '/uploads/photos'  # URL path for serving photos
        self._ensure_base_directory()
        logger.info(f"Local photo service initialized with directory: {self.base_upload_dir}")
    
    def _ensure_base_directory(self):
        """Create base upload directory if it doesn't exist"""
        try:
            os.makedirs(self.base_upload_dir, exist_ok=True)
            logger.info(f"Upload directory ready: {self.base_upload_dir}")
        except Exception as e:
            logger.error(f"Failed to create upload directory: {str(e)}")
    
    def is_available(self) -> bool:
        """Check if local storage is available"""
        return os.path.exists(self.base_upload_dir) and os.access(self.base_upload_dir, os.W_OK)
    
    async def upload_attendance_photo(
        self, 
        photo_data: bytes, 
        filename: str, 
        employee_id: str, 
        timestamp: str,
        attendance_type: str
    ) -> Optional[Dict[str, Any]]:
        """Upload attendance photo to local storage"""
        try:
            # Parse timestamp to create date-based folder structure
            if isinstance(timestamp, str):
                photo_datetime = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
            else:
                photo_datetime = timestamp
            
            # Create organized folder structure: YYYY/MM/DD
            year = photo_datetime.strftime('%Y')
            month = photo_datetime.strftime('%m-%B')
            day = photo_datetime.strftime('%d')
            
            folder_path = os.path.join(self.base_upload_dir, year, month, day)
            
            # Create directory structure
            os.makedirs(folder_path, exist_ok=True)
            
            # Generate unique filename to avoid conflicts
            file_extension = os.path.splitext(filename)[1] or '.jpg'
            unique_filename = f"{filename.replace(file_extension, '')}_{uuid.uuid4().hex[:8]}{file_extension}"
            
            # Full file path
            file_path = os.path.join(folder_path, unique_filename)
            
            # Write photo data to file
            with open(file_path, 'wb') as f:
                f.write(photo_data)
            
            # Generate URL for accessing the photo
            relative_path = os.path.join(year, month, day, unique_filename)
            photo_url = f"{self.base_url}/{relative_path}".replace('\\', '/')  # Ensure forward slashes
            
            # Make URL accessible from frontend (will be served by FastAPI static files)
            # URL will be: http://your-backend-url/uploads/photos/YYYY/MM/DD/filename.jpg
            
            result = {
                'file_path': file_path,
                'filename': unique_filename,
                'photo_url': photo_url,
                'size': len(photo_data),
                'folder': folder_path
            }
            
            logger.info(f"Successfully saved photo: {unique_filename} ({len(photo_data)} bytes)")
            logger.info(f"Photo accessible at: {photo_url}")
            
            return result
            
        except Exception as e:
            logger.error(f"Photo upload failed: {str(e)}")
            return None
    
    def get_photo_stats(self) -> Dict[str, Any]:
        """Get statistics about stored photos"""
        try:
            total_files = 0
            total_size = 0
            
            for root, dirs, files in os.walk(self.base_upload_dir):
                for file in files:
                    if file.lower().endswith(('.jpg', '.jpeg', '.png', '.gif')):
                        file_path = os.path.join(root, file)
                        try:
                            file_size = os.path.getsize(file_path)
                            total_files += 1
                            total_size += file_size
                        except OSError:
                            continue
            
            return {
                'total_photos': total_files,
                'total_size_bytes': total_size,
                'total_size_mb': round(total_size / (1024 * 1024), 2),
                'storage_path': self.base_upload_dir
            }
            
        except Exception as e:
            logger.error(f"Failed to get photo stats: {str(e)}")
            return {
                'total_photos': 0,
                'total_size_bytes': 0,
                'total_size_mb': 0,
                'storage_path': self.base_upload_dir,
                'error': str(e)
            }
    
    def cleanup_old_photos(self, days_old: int = 90) -> Dict[str, Any]:
        """Clean up photos older than specified days"""
        try:
            from datetime import timedelta
            
            cutoff_date = datetime.now() - timedelta(days=days_old)
            deleted_files = 0
            deleted_size = 0
            
            for root, dirs, files in os.walk(self.base_upload_dir):
                for file in files:
                    if file.lower().endswith(('.jpg', '.jpeg', '.png', '.gif')):
                        file_path = os.path.join(root, file)
                        try:
                            file_stat = os.stat(file_path)
                            file_date = datetime.fromtimestamp(file_stat.st_mtime)
                            
                            if file_date < cutoff_date:
                                file_size = file_stat.st_size
                                os.remove(file_path)
                                deleted_files += 1
                                deleted_size += file_size
                                logger.info(f"Deleted old photo: {file}")
                                
                        except OSError as e:
                            logger.warning(f"Could not process file {file}: {str(e)}")
                            continue
            
            # Remove empty directories
            self._remove_empty_dirs(self.base_upload_dir)
            
            return {
                'deleted_files': deleted_files,
                'deleted_size_bytes': deleted_size,
                'deleted_size_mb': round(deleted_size / (1024 * 1024), 2),
                'cutoff_days': days_old
            }
            
        except Exception as e:
            logger.error(f"Cleanup failed: {str(e)}")
            return {
                'deleted_files': 0,
                'deleted_size_bytes': 0,
                'deleted_size_mb': 0,
                'error': str(e)
            }
    
    def _remove_empty_dirs(self, path: str):
        """Remove empty directories recursively"""
        try:
            for root, dirs, files in os.walk(path, topdown=False):
                for dir_name in dirs:
                    dir_path = os.path.join(root, dir_name)
                    try:
                        if not os.listdir(dir_path):  # Directory is empty
                            os.rmdir(dir_path)
                            logger.info(f"Removed empty directory: {dir_path}")
                    except OSError:
                        pass  # Directory not empty or permission error
        except Exception as e:
            logger.warning(f"Error removing empty directories: {str(e)}")

# Create global instance
local_photo_service = LocalPhotoService()