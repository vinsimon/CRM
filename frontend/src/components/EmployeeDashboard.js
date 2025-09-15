import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Clock, MapPin, LogOut, User, Calendar, CheckCircle, XCircle, MessageSquare, Send, Camera } from 'lucide-react';
import { toast } from 'sonner';
import CameraCapture from './CameraCapture';

const EmployeeDashboard = ({ user, onLogout, axiosInstance }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [comment, setComment] = useState('');
  const [schedule, setSchedule] = useState(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [pendingAttendanceType, setPendingAttendanceType] = useState(null);

  useEffect(() => {
    const updateTaipeiTime = () => {
      // Get current UTC time and add 8 hours for Taipei (UTC+8)
      const now = new Date();
      const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
      const taipeiTime = new Date(utc + (8 * 3600000)); // Add 8 hours in milliseconds
      setCurrentTime(taipeiTime);
    };

    // Set initial time
    updateTaipeiTime();
    
    const timer = setInterval(updateTaipeiTime, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchTodayAttendance();
    fetchMySchedule();
  }, [user]); // Re-fetch data when user changes (login/logout)

  // Reset component state when user changes (fresh login)
  useEffect(() => {
    if (user) {
      setTodayAttendance([]);
      setSchedule(null);
      setComment('');
      setLocation(null);
      setIsSubmitting(false);
      setIsLoadingLocation(false);
    }
  }, [user?.id]); // Reset state when user ID changes

  const fetchTodayAttendance = async () => {
    try {
      const response = await axiosInstance.get('/attendance/today');
      const records = response.data.records || [];
      setTodayAttendance(records);
      console.log('Fetched today attendance:', records.length, 'records');
    } catch (error) {
      console.error('Error fetching attendance:', error);
      setTodayAttendance([]); // Reset to empty array on error
    }
  };

  const fetchMySchedule = async () => {
    try {
      const response = await axiosInstance.get('/schedule/my-schedule');
      setSchedule(response.data);
    } catch (error) {
      console.error('Error fetching schedule:', error);
    }
  };

  const getCurrentLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by this browser'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy
          };
          resolve(coords);
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000
        }
      );
    });
  };

  const handleAttendance = async (type) => {
    setPendingAttendanceType(type);
    setIsCameraOpen(true);
  };

  const handlePhotoCapture = async (photoBlob) => {
    setIsSubmitting(true);
    setIsLoadingLocation(true);
    
    try {
      // Get current location
      const coords = await getCurrentLocation();
      setLocation(coords);
      
      const locationData = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        address: `Lat: ${coords.latitude.toFixed(6)}, Lng: ${coords.longitude.toFixed(6)}`
      };

      // Prepare form data for file upload
      const formData = new FormData();
      formData.append('type', pendingAttendanceType);
      formData.append('location', JSON.stringify(locationData));
      if (comment.trim()) {
        formData.append('comment', comment.trim());
      }
      
      // Add photo if captured
      if (photoBlob) {
        const timestamp = new Date().toISOString();
        const filename = `attendance_${user.employee_id || user.id}_${timestamp}.jpg`;
        formData.append('photo', photoBlob, filename);
      }

      // Submit attendance with photo
      await axiosInstance.post('/attendance', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      // Clear comment after successful submission
      setComment('');

      // Refresh today's attendance
      await fetchTodayAttendance();
      
      const photoStatus = photoBlob ? 'with photo' : 'without photo';
      toast.success(`${pendingAttendanceType === 'time_in' ? 'Time In' : 'Time Out'} recorded successfully ${photoStatus}!`);
      
    } catch (error) {
      console.error('Error recording attendance:', error);
      if (error.message && error.message.includes('Geolocation')) {
        toast.error('Location permission is required to record attendance');
      } else {
        toast.error(error.response?.data?.detail || 'Failed to record attendance');
      }
    } finally {
      setIsLoadingLocation(false);
      setIsSubmitting(false);
      setPendingAttendanceType(null);
      setIsCameraOpen(false);
    }
  };

  // Helper function to format timestamp from backend (already in Taipei time)
  const formatTimestampFromBackend = (timestamp) => {
    let timeStr;
    
    if (timestamp.includes('+08:00')) {
      // New format: "2025-09-02T09:03:39.503555+08:00" (already Taipei time)
      timeStr = timestamp.split('T')[1].split('+')[0]; // Gets "09:03:39.503555"
    } else {
      // Old format: "2025-09-02T00:46:12.616000" (UTC time, need to add 8 hours)
      const utcTime = new Date(timestamp + 'Z'); // Add Z to indicate UTC
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000)); // Add 8 hours
      timeStr = taipeiTime.toISOString().split('T')[1].split('.')[0]; // Gets "HH:MM:SS"
    }
    
    const [hours, minutes] = timeStr.split(':');
    const hour24 = parseInt(hours);
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12.toString().padStart(2, '0')}:${minutes} ${ampm}`;
  };

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const formatDate = (date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getLastTimeIn = () => {
    // Get the most recent time_in record (sort by timestamp descending)
    const timeInRecords = todayAttendance
      .filter(record => record.type === 'time_in')
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return timeInRecords[0] || null;
  };

  const getLastTimeOut = () => {
    // Get the most recent time_out record (sort by timestamp descending)
    const timeOutRecords = todayAttendance
      .filter(record => record.type === 'time_out')
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    return timeOutRecords[0] || null;
  };

  const canTimeIn = () => {
    const lastTimeIn = getLastTimeIn();
    const lastTimeOut = getLastTimeOut();
    
    // Can time in if:
    // 1. No time in records today, OR
    // 2. Last time out is more recent than last time in
    if (!lastTimeIn) return true; // No time in today
    if (!lastTimeOut) return false; // Timed in but never timed out
    
    return new Date(lastTimeOut.timestamp) > new Date(lastTimeIn.timestamp); // Last action was time out
  };

  const canTimeOut = () => {
    const lastTimeIn = getLastTimeIn();
    const lastTimeOut = getLastTimeOut();
    
    console.log('canTimeOut check:', {
      totalRecords: todayAttendance.length,
      lastTimeIn: lastTimeIn ? new Date(lastTimeIn.timestamp).toLocaleTimeString() : 'none',
      lastTimeOut: lastTimeOut ? new Date(lastTimeOut.timestamp).toLocaleTimeString() : 'none'
    });
    
    // Can time out if:
    // 1. There's a time in record today, AND
    // 2. Either no time out exists OR last time in is more recent than last time out
    if (!lastTimeIn) {
      console.log('canTimeOut: false - no time in record');
      return false; // Haven't timed in yet
    }
    if (!lastTimeOut) {
      console.log('canTimeOut: true - timed in but never timed out');
      return true; // Timed in but never timed out
    }
    
    const canTimeout = new Date(lastTimeIn.timestamp) > new Date(lastTimeOut.timestamp);
    console.log('canTimeOut:', canTimeout, '- last action was', canTimeout ? 'time in' : 'time out');
    return canTimeout; // Last action was time in
  };

  const isWorkingHours = () => {
    if (!schedule || !schedule.schedule_data) return true; // If no schedule, allow anytime
    
    const now = new Date();
    const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' });
    const todaySchedule = schedule.schedule_data[currentDay];
    
    if (!todaySchedule || !todaySchedule.enabled) return false; // Not a work day
    
    const currentTime = now.getHours() * 100 + now.getMinutes();
    const startTime = parseInt(todaySchedule.start_time.replace(':', ''));
    const endTime = parseInt(todaySchedule.end_time.replace(':', ''));
    
    return currentTime >= startTime && currentTime <= endTime;
  };

  const getTodaySchedule = () => {
    if (!schedule || !schedule.schedule_data) return null;
    
    const currentDay = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    return schedule.schedule_data[currentDay];
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <img 
                src="https://customer-assets.emergentagent.com/job_attendance-gps/artifacts/4z15s1ak_ISOURCE%20FINAL_LOGO.jpg"
                alt="iSOURCE Logo"
                className="h-8 w-auto object-contain"
              />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">{user.full_name}</h1>
                <div className="flex items-center space-x-4 text-sm text-gray-500">
                  <span>{user.employee_id || user.email}</span>
                  {user.position && <span>• {user.position}</span>}
                  {user.department && <span>• {user.department}</span>}
                  {user.branch && <span>• {user.branch}</span>}
                </div>
              </div>
            </div>
            <Button
              onClick={onLogout}
              variant="ghost"
              size="sm"
              className="text-gray-600 hover:text-gray-900"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="space-y-8">
          {/* Current Time Display */}
          <Card className="glass shadow-xl border-0 fade-in">
            <CardContent className="text-center py-12">
              <div className="space-y-4">
                <div className="digital-clock">
                  <div className="text-6xl md:text-7xl font-bold text-gray-900 mb-2">
                    {formatTime(currentTime)}
                  </div>
                  <div className="text-xl text-gray-600 font-medium">
                    {formatDate(currentTime)}
                  </div>
                </div>
                <div className="text-sm text-gray-500">
                  Asia/Taipei (UTC+8)
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Schedule Display */}
          {schedule && (
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.1s' }}>
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                  <Calendar className="h-5 w-5 text-indigo-600 mr-2" />
                  Today's Schedule ({new Date().toLocaleDateString('en-US', { weekday: 'long' })})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {getTodaySchedule() ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-gray-600">
                        <p><strong>Work Hours:</strong> {getTodaySchedule().start_time} - {getTodaySchedule().end_time}</p>
                      </div>
                      <div className={`px-3 py-1 rounded-full text-xs font-medium ${
                        isWorkingHours() ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {isWorkingHours() ? 'Work Hours' : 'Outside Work Hours'}
                      </div>
                    </div>
                    
                    {/* Weekly Schedule Overview */}
                    <div className="mt-4 p-3 bg-white bg-opacity-50 rounded-lg">
                      <p className="text-xs font-medium text-gray-700 mb-2">This Week's Schedule:</p>
                      <div className="grid grid-cols-7 gap-1 text-xs">
                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                          const daySchedule = schedule.schedule_data[day];
                          const isToday = day === new Date().toLocaleDateString('en-US', { weekday: 'long' });
                          
                          return (
                            <div key={day} className={`text-center p-2 rounded ${
                              isToday ? 'bg-indigo-100 border border-indigo-300' : 'bg-gray-50'
                            }`}>
                              <div className="font-medium text-gray-700">{day.substr(0, 3)}</div>
                              {daySchedule && daySchedule.enabled ? (
                                <div className="text-xs text-gray-600">
                                  <div>{daySchedule.start_time}</div>
                                  <div>{daySchedule.end_time}</div>
                                </div>
                              ) : (
                                <div className="text-xs text-gray-400">Off</div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <div className="text-sm text-gray-500">No work scheduled for today</div>
                    <div className="px-3 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 mt-2 inline-block">
                      Day Off
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Comment Box for Field Employees */}
          <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.2s' }}>
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                <MessageSquare className="h-5 w-5 text-indigo-600 mr-2" />
                Field Notes / Comments
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <Label htmlFor="comment" className="text-sm font-medium text-gray-700">
                  Add a note with your attendance (optional)
                </Label>
                <Textarea
                  id="comment"
                  placeholder="e.g., Working on client site, Meeting with supervisor, Equipment maintenance..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-[80px] resize-none"
                  maxLength={500}
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>This note will be attached to your next time in/out record</span>
                  <span>{comment.length}/500</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Buttons */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.3s' }}>
              <CardHeader className="text-center">
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center justify-center">
                  <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                  Time In
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center pb-6">
                <Button
                  onClick={() => handleAttendance('time_in')}
                  disabled={!canTimeIn() || isSubmitting}
                  className="w-full py-6 text-lg font-medium bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 btn-animate"
                >
                  {isSubmitting && isLoadingLocation ? (
                    <div className="flex items-center justify-center">
                      <div className="loading-spinner mr-2"></div>
                      Getting Location...
                    </div>
                  ) : (
                    <>
                      <Camera className="h-5 w-5 mr-2" />
                      {canTimeIn() ? 'Clock In with Photo' : 'Already Clocked In'}
                    </>
                  )}
                </Button>
                {getLastTimeIn() && (
                  <p className="text-sm text-gray-500 mt-3">
                    Last Time In: {formatTimestampFromBackend(getLastTimeIn().timestamp)}
                  </p>
                )}
              </CardContent>
            </Card>

            <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.4s' }}>
              <CardHeader className="text-center">
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-red-600 mr-2" />
                  Time Out
                </CardTitle>
              </CardHeader>
              <CardContent className="text-center pb-6">
                <Button
                  onClick={() => handleAttendance('time_out')}
                  disabled={!canTimeOut() || isSubmitting}
                  className="w-full py-6 text-lg font-medium bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 btn-animate"
                >
                  {isSubmitting && isLoadingLocation ? (
                    <div className="flex items-center justify-center">
                      <div className="loading-spinner mr-2"></div>
                      Getting Location...
                    </div>
                  ) : (
                    <>
                      <Camera className="h-5 w-5 mr-2" />
                      {canTimeOut() ? 'Clock Out with Photo' : (getLastTimeIn() ? 'Already Clocked Out' : 'Clock In First')}
                    </>
                  )}
                </Button>
                {getLastTimeOut() && (
                  <p className="text-sm text-gray-500 mt-3">
                    Last Time Out: {formatTimestampFromBackend(getLastTimeOut().timestamp)}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Location Status */}
          {location && (
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.5s' }}>
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                  <MapPin className="h-5 w-5 text-indigo-600 mr-2" />
                  Current Location
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm text-gray-600">
                  <p><strong>Latitude:</strong> {location.latitude.toFixed(6)}</p>
                  <p><strong>Longitude:</strong> {location.longitude.toFixed(6)}</p>
                  <p><strong>Accuracy:</strong> ±{location.accuracy?.toFixed(0) || 'N/A'} meters</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Today's Activity */}
          {todayAttendance.length > 0 && (
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.6s' }}>
              <CardHeader>
                <CardTitle className="text-lg font-semibold text-gray-900 flex items-center">
                  <Calendar className="h-5 w-5 text-indigo-600 mr-2" />
                  Today's Activity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {todayAttendance.map((record, index) => (
                    <div
                      key={record.id}
                      className="flex items-start justify-between p-3 bg-white bg-opacity-50 rounded-lg"
                    >
                      <div className="flex items-start space-x-3">
                        {record.type === 'time_in' ? (
                          <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
                        )}
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 capitalize">
                            {record.type.replace('_', ' ')}
                          </p>
                          <p className="text-sm text-gray-500">
                            {formatTimestampFromBackend(record.timestamp)}
                          </p>
                          {record.comment && (
                            <div className="mt-2 p-2 bg-blue-50 rounded-md">
                              <p className="text-sm text-blue-800">
                                <MessageSquare className="h-3 w-3 inline mr-1" />
                                {record.comment}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                      {record.location && (
                        <MapPin className="h-4 w-4 text-gray-400 mt-0.5" />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* Camera Capture Modal */}
      <CameraCapture 
        isOpen={isCameraOpen}
        onClose={() => {
          setIsCameraOpen(false);
          setPendingAttendanceType(null);
        }}
        onCapture={handlePhotoCapture}
        attendanceType={pendingAttendanceType}
      />
    </div>
  );
};

export default EmployeeDashboard;