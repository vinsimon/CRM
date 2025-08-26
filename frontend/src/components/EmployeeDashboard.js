import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Clock, MapPin, LogOut, User, Calendar, CheckCircle, XCircle } from 'lucide-react';
import { toast } from 'sonner';

const EmployeeDashboard = ({ user, onLogout, axiosInstance }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [location, setLocation] = useState(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [todayAttendance, setTodayAttendance] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    fetchTodayAttendance();
  }, []);

  const fetchTodayAttendance = async () => {
    try {
      const response = await axiosInstance.get('/attendance/today');
      setTodayAttendance(response.data.records);
    } catch (error) {
      console.error('Error fetching attendance:', error);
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
    setIsSubmitting(true);
    setIsLoadingLocation(true);
    
    try {
      // Get current location
      const coords = await getCurrentLocation();
      setLocation(coords);
      
      const locationData = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        address: `Lat: ${coords.latitude.toFixed(6)}, Lng: ${coords.longitude.toFixed(6)}`,
        timestamp: new Date().toISOString()
      };

      // Submit attendance
      await axiosInstance.post('/attendance', {
        type: type,
        location: locationData
      });

      // Refresh today's attendance
      await fetchTodayAttendance();
      
      toast.success(`${type === 'time_in' ? 'Time In' : 'Time Out'} recorded successfully!`);
      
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
    }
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
    return todayAttendance.find(record => record.type === 'time_in');
  };

  const getLastTimeOut = () => {
    return todayAttendance.find(record => record.type === 'time_out');
  };

  const canTimeIn = () => {
    const lastTimeIn = getLastTimeIn();
    const lastTimeOut = getLastTimeOut();
    
    if (!lastTimeIn) return true; // No time in today
    if (lastTimeOut && new Date(lastTimeOut.timestamp) > new Date(lastTimeIn.timestamp)) {
      return true; // Last action was time out
    }
    return false; // Already timed in
  };

  const canTimeOut = () => {
    const lastTimeIn = getLastTimeIn();
    const lastTimeOut = getLastTimeOut();
    
    if (!lastTimeIn) return false; // Haven't timed in yet
    if (!lastTimeOut) return true; // Timed in but not out
    return new Date(lastTimeIn.timestamp) > new Date(lastTimeOut.timestamp); // Last action was time in
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="h-10 w-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-lg flex items-center justify-center">
                <User className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-semibold text-gray-900">{user.full_name}</h1>
                <p className="text-sm text-gray-500">{user.employee_id || user.email}</p>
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
                  {Intl.DateTimeFormat().resolvedOptions().timeZone}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Buttons */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.2s' }}>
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
                      <Clock className="h-5 w-5 mr-2" />
                      {canTimeIn() ? 'Clock In' : 'Already Clocked In'}
                    </>
                  )}
                </Button>
                {getLastTimeIn() && (
                  <p className="text-sm text-gray-500 mt-3">
                    Last Time In: {new Date(getLastTimeIn().timestamp).toLocaleTimeString()}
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
                      <Clock className="h-5 w-5 mr-2" />
                      {canTimeOut() ? 'Clock Out' : (getLastTimeIn() ? 'Already Clocked Out' : 'Clock In First')}
                    </>
                  )}
                </Button>
                {getLastTimeOut() && (
                  <p className="text-sm text-gray-500 mt-3">
                    Last Time Out: {new Date(getLastTimeOut().timestamp).toLocaleTimeString()}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Location Status */}
          {location && (
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.6s' }}>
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
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.8s' }}>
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
                      className="flex items-center justify-between p-3 bg-white bg-opacity-50 rounded-lg"
                    >
                      <div className="flex items-center space-x-3">
                        {record.type === 'time_in' ? (
                          <CheckCircle className="h-5 w-5 text-green-600" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-600" />
                        )}
                        <div>
                          <p className="font-medium text-gray-900 capitalize">
                            {record.type.replace('_', ' ')}
                          </p>
                          <p className="text-sm text-gray-500">
                            {new Date(record.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                      {record.location && (
                        <MapPin className="h-4 w-4 text-gray-400" />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
};

export default EmployeeDashboard;