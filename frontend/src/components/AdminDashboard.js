import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Calendar as CalendarComponent } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { 
  LayoutDashboard, 
  Users, 
  FileText, 
  Calendar, 
  LogOut, 
  Plus, 
  Edit, 
  Trash2,
  UserCheck,
  UserX,
  Clock,
  MapPin,
  TrendingUp,
  Activity,
  Download,
  Printer,
  Filter,
  CalendarIcon,
  FileDown,
  Table,
  MessageSquare,
  User,
  Menu,
  Home,
  BarChart3,
  CalendarCheck,
  Building2,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { toast } from 'sonner';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns';
import { cn } from '../lib/utils';

const AdminDashboard = ({ user, onLogout, axiosInstance }) => {
  const [employees, setEmployees] = useState([]);
  const [admins, setAdmins] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [filteredAttendance, setFilteredAttendance] = useState([]);
  const [employeeSearchTerm, setEmployeeSearchTerm] = useState('');
  const [schedules, setSchedules] = useState([]);
  
  // HRIS Side Menu State
  const [activeMenuItem, setActiveMenuItem] = useState('dashboard');
  const [isHRISOpen, setIsHRISOpen] = useState(false);
  const [stats, setStats] = useState({});
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isCreateAdminDialogOpen, setIsCreateAdminDialogOpen] = useState(false);
  const [isEditAdminDialogOpen, setIsEditAdminDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isEditAttendanceDialogOpen, setIsEditAttendanceDialogOpen] = useState(false);
  const [isScheduleDialogOpen, setIsScheduleDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [selectedAttendance, setSelectedAttendance] = useState(null);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [newEmployee, setNewEmployee] = useState({
    email: '',
    password: '',
    full_name: '',
    employee_id: '',
    branch: '',
    position: '',
    department: ''
  });

  const [newAdmin, setNewAdmin] = useState({
    email: '',
    password: '',
    full_name: ''
  });

  const [newSchedule, setNewSchedule] = useState({
    user_id: '',
    schedule_data: {
      Monday: { start_time: '09:00', end_time: '17:00', enabled: true },
      Tuesday: { start_time: '09:00', end_time: '17:00', enabled: true },
      Wednesday: { start_time: '09:00', end_time: '17:00', enabled: true },
      Thursday: { start_time: '09:00', end_time: '17:00', enabled: true },
      Friday: { start_time: '09:00', end_time: '17:00', enabled: true },
      Saturday: { start_time: '09:00', end_time: '13:00', enabled: false },
      Sunday: { start_time: '09:00', end_time: '13:00', enabled: false }
    }
  });

  // Report filters
  const [reportFilters, setReportFilters] = useState({
    startDate: '',
    endDate: '',
    employeeId: 'all',
    attendanceType: 'all',
    branch: 'all'
  });

  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    fetchEmployees();
    fetchAdmins();
    fetchAttendance();
    fetchSchedules();
    fetchStats();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [attendance, reportFilters]);

  const fetchEmployees = async () => {
    try {
      const response = await axiosInstance.get('/employees');
      setEmployees(response.data);
    } catch (error) {
      toast.error('Failed to fetch employees');
    }
  };

  const fetchAttendance = async () => {
    try {
      const response = await axiosInstance.get('/attendance');
      setAttendance(response.data);
    } catch (error) {
      toast.error('Failed to fetch attendance data');
    }
  };

  const fetchAdmins = async () => {
    try {
      const response = await axiosInstance.get('/admins');
      setAdmins(response.data);
    } catch (error) {
      console.error('Failed to fetch admins:', error);
    }
  };

  const fetchSchedules = async () => {
    try {
      const response = await axiosInstance.get('/schedule');
      setSchedules(response.data);
    } catch (error) {
      console.error('Failed to fetch schedules:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axiosInstance.get('/dashboard/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const applyFilters = () => {
    let filtered = [...attendance];

    // Apply date filters with proper Taipei timezone handling
    if (reportFilters.startDate || reportFilters.endDate) {
      filtered = filtered.filter(record => {
        // Extract date from timestamp correctly (handling both formats)
        let recordDateStr;
        if (record.timestamp.includes('+08:00')) {
          // New format: "2025-09-05T07:59:30.123456+08:00" (already Taipei time)
          recordDateStr = record.timestamp.split('T')[0]; // Gets "2025-09-05"
        } else {
          // Old format: "2025-09-04T23:59:30.123456" (UTC time, need to add 8 hours)
          const utcTime = new Date(record.timestamp + 'Z');
          const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000));
          recordDateStr = taipeiTime.toISOString().split('T')[0]; // Gets "YYYY-MM-DD"
        }
        
        // Check if record date falls within the filter range
        const recordDate = recordDateStr;
        const startDateFilter = reportFilters.startDate || '1900-01-01';
        const endDateFilter = reportFilters.endDate || '2099-12-31';
        
        return recordDate >= startDateFilter && recordDate <= endDateFilter;
      });
    }

    // Apply employee filter
    if (reportFilters.employeeId !== 'all') {
      filtered = filtered.filter(record => record.user_id === reportFilters.employeeId);
    }

    // Apply attendance type filter
    if (reportFilters.attendanceType !== 'all') {
      filtered = filtered.filter(record => record.type === reportFilters.attendanceType);
    }

    // Apply branch filter
    if (reportFilters.branch !== 'all') {
      // Filter by employee's branch - need to match user_id with employee data
      filtered = filtered.filter(record => {
        const employee = employees.find(emp => emp.id === record.user_id);
        return employee && employee.branch === reportFilters.branch;
      });
    }

    setFilteredAttendance(filtered);
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/employees', newEmployee);
      toast.success('Employee created successfully');
      setIsCreateDialogOpen(false);
      setNewEmployee({ email: '', password: '', full_name: '', employee_id: '', branch: '', position: '', department: '' });
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create employee');
    }
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/employees/${selectedEmployee.id}`, selectedEmployee);
      toast.success('Employee updated successfully');
      setIsEditDialogOpen(false);
      setSelectedEmployee(null);
      fetchEmployees();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update employee');
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    if (window.confirm('Are you sure you want to delete this employee?')) {
      try {
        await axiosInstance.delete(`/employees/${employeeId}`);
        toast.success('Employee deleted successfully');
        fetchEmployees();
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Failed to delete employee');
      }
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      const adminData = {
        ...newAdmin,
        role: 'admin'
      };
      await axiosInstance.post('/employees', adminData);
      toast.success('Admin account created successfully');
      setIsCreateAdminDialogOpen(false);
      setNewAdmin({ email: '', password: '', full_name: '' });
      fetchAdmins();
      fetchEmployees(); // Refresh employees list too
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create admin account');
    }
  };

  const handleUpdateAdmin = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/employees/${selectedAdmin.id}`, selectedAdmin);
      toast.success('Admin account updated successfully');
      setIsEditAdminDialogOpen(false);
      setSelectedAdmin(null);
      fetchAdmins();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update admin account');
    }
  };

  const handleDeleteAdmin = async (adminId, adminEmail) => {
    // Prevent admin from deleting themselves
    if (adminEmail === user.email) {
      toast.error('You cannot delete your own admin account');
      return;
    }

    const confirmMessage = `Are you sure you want to delete this admin account?\n\nThis action cannot be undone and will remove all administrative access for this user.`;
    
    if (window.confirm(confirmMessage)) {
      try {
        await axiosInstance.delete(`/employees/${adminId}`);
        toast.success('Admin account deleted successfully');
        fetchAdmins();
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Failed to delete admin account');
      }
    }
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/schedule', newSchedule);
      toast.success('Schedule created successfully');
      setIsScheduleDialogOpen(false);
      setNewSchedule({
        user_id: '',
        schedule_data: {
          Monday: { start_time: '09:00', end_time: '17:00', enabled: true },
          Tuesday: { start_time: '09:00', end_time: '17:00', enabled: true },
          Wednesday: { start_time: '09:00', end_time: '17:00', enabled: true },
          Thursday: { start_time: '09:00', end_time: '17:00', enabled: true },
          Friday: { start_time: '09:00', end_time: '17:00', enabled: true },
          Saturday: { start_time: '09:00', end_time: '13:00', enabled: false },
          Sunday: { start_time: '09:00', end_time: '13:00', enabled: false }
        }
      });
      fetchSchedules();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create schedule');
    }
  };

  const handleUpdateAttendance = async (e) => {
    e.preventDefault();
    try {
      const attendanceData = {
        type: selectedAttendance.type,
        location: selectedAttendance.location,
        comment: selectedAttendance.comment
      };
      await axiosInstance.put(`/attendance/${selectedAttendance.id}`, attendanceData);
      toast.success('Attendance record updated successfully');
      setIsEditAttendanceDialogOpen(false);
      setSelectedAttendance(null);
      fetchAttendance();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to update attendance record');
    }
  };

  const handleDeleteAttendance = async (attendanceId, employeeName) => {
    const confirmMessage = `Are you sure you want to delete this attendance record for ${employeeName}?\n\nThis action cannot be undone.`;
    
    if (window.confirm(confirmMessage)) {
      try {
        await axiosInstance.delete(`/attendance/${attendanceId}`);
        toast.success('Attendance record deleted successfully');
        fetchAttendance();
        fetchStats(); // Refresh dashboard stats
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Failed to delete attendance record');
      }
    }
  };

  const handleDeleteSchedule = async (scheduleId) => {
    if (window.confirm('Are you sure you want to delete this schedule?')) {
      try {
        await axiosInstance.delete(`/schedule/${scheduleId}`);
        toast.success('Schedule deleted successfully');
        fetchSchedules();
      } catch (error) {
        toast.error(error.response?.data?.detail || 'Failed to delete schedule');
      }
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper function to format timestamp from backend (already in Taipei time)
  const formatTimestampFromBackend = (timestamp) => {
    let timeStr;
    
    if (timestamp.includes('+08:00')) {
      // New format: "2025-09-02T09:15:39.503555+08:00" (already Taipei time)
      timeStr = timestamp.split('T')[1].split('+')[0]; // Gets "09:15:39.503555"
    } else {
      // Old format: "2025-09-02T01:15:12.616000" (UTC time, need to add 8 hours)
      const utcTime = new Date(timestamp + 'Z'); // Add Z to indicate UTC
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000)); // Add 8 hours
      timeStr = taipeiTime.toISOString().split('T')[1].split('.')[0]; // Gets "HH:MM:SS"
    }
    
    const [hours, minutes, seconds] = timeStr.split(':');
    const hour24 = parseInt(hours);
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12.toString().padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
  };

  // Helper function to format date from backend timestamp (handles timezone correctly)
  const formatDateFromBackend = (timestamp) => {
    let dateStr;
    
    if (timestamp.includes('+08:00')) {
      // New format: "2025-09-02T09:15:39.503555+08:00" (already Taipei time)
      dateStr = timestamp.split('T')[0]; // Gets "2025-09-02"
    } else {
      // Old format: "2025-09-02T01:15:12.616000" (UTC time, need to add 8 hours)
      const utcTime = new Date(timestamp + 'Z'); // Add Z to indicate UTC
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000)); // Add 8 hours
      dateStr = taipeiTime.toISOString().split('T')[0]; // Gets "YYYY-MM-DD"
    }
    
    // Format the date as "MMM dd, yyyy"
    const [year, month, day] = dateStr.split('-');
    const date = new Date(year, month - 1, day); // month is 0-indexed
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  // Helper function to format timestamp for CSV (24-hour format)
  const formatTimestampForCSV = (timestamp) => {
    let timeStr;
    
    if (timestamp.includes('+08:00')) {
      // New format: "2025-09-02T09:15:39.503555+08:00" (already Taipei time)
      timeStr = timestamp.split('T')[1].split('+')[0].split('.')[0]; // Gets "09:15:39"
    } else {
      // Old format: "2025-09-02T01:15:12.616000" (UTC time, need to add 8 hours)
      const utcTime = new Date(timestamp + 'Z'); // Add Z to indicate UTC
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000)); // Add 8 hours
      timeStr = taipeiTime.toISOString().split('T')[1].split('.')[0]; // Gets "HH:MM:SS"
    }
    
    return timeStr; // Return 24-hour format for CSV
  };

  // Helper function to format date for CSV (YYYY-MM-DD format)
  const formatDateForCSV = (timestamp) => {
    let dateStr;
    
    if (timestamp.includes('+08:00')) {
      // New format: "2025-09-02T09:15:39.503555+08:00" (already Taipei time)
      dateStr = timestamp.split('T')[0]; // Gets "2025-09-02"
    } else {
      // Old format: "2025-09-02T01:15:12.616000" (UTC time, need to add 8 hours)
      const utcTime = new Date(timestamp + 'Z'); // Add Z to indicate UTC
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000)); // Add 8 hours
      dateStr = taipeiTime.toISOString().split('T')[0]; // Gets "YYYY-MM-DD"
    }
    
    return dateStr; // Return YYYY-MM-DD format for CSV
  };

  const getTodayAttendance = () => {
    const today = new Date().toDateString();
    return attendance.filter(record => 
      new Date(record.timestamp).toDateString() === today
    );
  };

  // Get unique branches from employees data
  const getUniqueBranches = () => {
    const branches = employees
      .map(emp => emp.branch)
      .filter(branch => branch && branch.trim() !== '') // Remove empty branches
      .filter((branch, index, array) => array.indexOf(branch) === index) // Remove duplicates
      .sort(); // Sort alphabetically
    return branches;
  };

  // Filter employees based on search term
  const getFilteredEmployees = () => {
    if (!employeeSearchTerm) {
      return employees;
    }
    
    const searchLower = employeeSearchTerm.toLowerCase();
    return employees.filter(employee => 
      employee.full_name?.toLowerCase().includes(searchLower) ||
      employee.email?.toLowerCase().includes(searchLower) ||
      employee.employee_id?.toLowerCase().includes(searchLower) ||
      employee.branch?.toLowerCase().includes(searchLower) ||
      employee.position?.toLowerCase().includes(searchLower) ||
      employee.department?.toLowerCase().includes(searchLower)
    );
  };

  // Get employees organized by branches for HRIS Attendance view
  const getEmployeesByBranch = () => {
    const activeEmployees = employees.filter(emp => emp.is_active);
    const branches = {};
    
    activeEmployees.forEach(employee => {
      const branch = employee.branch || 'No Branch';
      if (!branches[branch]) {
        branches[branch] = [];
      }
      branches[branch].push(employee);
    });
    
    // Sort branches alphabetically and employees within each branch
    Object.keys(branches).forEach(branch => {
      branches[branch].sort((a, b) => a.full_name.localeCompare(b.full_name));
    });
    
    return branches;
  };

  // Export Functions
  const exportToCSV = () => {
    setIsExporting(true);
    try {
      const headers = ['Employee Name', 'Employee ID', 'Branch', 'Position', 'Department', 'Type', 'Date', 'Time', 'Location', 'Comments'];
      const csvContent = [
        headers.join(','),
        ...filteredAttendance.map(record => {
          const employee = employees.find(emp => emp.id === record.user_id);
          return [
            record.user_name,
            employee?.employee_id || 'N/A',
            employee?.branch || 'N/A',
            employee?.position || 'N/A', 
            employee?.department || 'N/A',
            record.type.replace('_', ' ').toUpperCase(),
            formatDateForCSV(record.timestamp),
            formatTimestampForCSV(record.timestamp),
            record.location ? `"${record.location.latitude}, ${record.location.longitude}"` : 'N/A',
            record.comment ? `"${record.comment.replace(/"/g, '""')}"` : 'No comment'
          ].join(',');
        })
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance-report-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      
      toast.success('CSV exported successfully');
    } catch (error) {
      toast.error('Failed to export CSV');
    } finally {
      setIsExporting(false);
    }
  };

  const exportToPDF = async () => {
    setIsExporting(true);
    try {
      const element = document.getElementById('attendance-report-table');
      
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: true
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('l', 'mm', 'a4'); // landscape orientation
      
      // Add title
      pdf.setFontSize(20);
      pdf.text('AttendanceGPS - Attendance Report', 20, 20);
      
      // Add date range
      pdf.setFontSize(12);
      let dateRangeText = 'Period: All Records';
      if (reportFilters.startDate || reportFilters.endDate) {
        const start = reportFilters.startDate ? format(new Date(reportFilters.startDate), 'MMM dd, yyyy') : 'Beginning';
        const end = reportFilters.endDate ? format(new Date(reportFilters.endDate), 'MMM dd, yyyy') : 'Present';
        dateRangeText = `Period: ${start} - ${end}`;
      }
      pdf.text(dateRangeText, 20, 30);
      
      // Add generated date
      pdf.text(`Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}`, 20, 37);
      
      // Add table
      const imgWidth = 257; // A4 landscape width minus margins
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 20, 45, imgWidth, imgHeight);
      
      pdf.save(`attendance-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
      toast.success('PDF exported successfully');
    } catch (error) {
      toast.error('Failed to export PDF');
      console.error('PDF export error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const printReport = () => {
    const printContent = document.getElementById('attendance-report-table');
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <html>
        <head>
          <title>AttendanceGPS - Attendance Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #4f46e5; text-align: center; }
            .header { margin-bottom: 20px; text-align: center; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f8f9fa; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .meta-info { font-size: 12px; color: #666; margin-bottom: 15px; }
          </style>
        </head>
        <body>
          <h1>AttendanceGPS - Attendance Report</h1>
          <div class="header">
            <div class="meta-info">Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}</div>
            <div class="meta-info">Total Records: ${filteredAttendance.length}</div>
          </div>
          ${printContent.outerHTML}
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.print();
  };

  const renderContent = () => {
    switch (activeMenuItem) {
      case 'dashboard':
        return (
          <div className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="glass shadow-lg border-0 card-hover fade-in">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Total Employees</CardTitle>
                  <Users className="h-5 w-5 text-indigo-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-gray-900">{stats.total_employees || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Active employees</div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.1s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Present Today</CardTitle>
                  <UserCheck className="h-5 w-5 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">{stats.present_today || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    Unique employees clocked in
                    {stats.total_time_ins_today && stats.total_time_ins_today > stats.present_today && (
                      <span className="ml-1">({stats.total_time_ins_today} total check-ins)</span>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.2s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Absent Today</CardTitle>
                  <UserX className="h-5 w-5 text-red-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-600">{stats.absent_today || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Employees not checked in</div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.3s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Attendance Rate</CardTitle>
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-blue-600">{stats.attendance_rate || 0}%</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {stats.employees_still_in !== undefined && (
                      <span>{stats.employees_still_in} still in office</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.4s' }}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  <span>Today's Activity</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {getTodayAttendance().slice(0, 10).map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-3 bg-white bg-opacity-50 rounded-lg hover:bg-white hover:bg-opacity-70 transition-colors">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className={`h-2 w-2 rounded-full ${record.type === 'time_in' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{record.user_name}</p>
                          <div className="flex items-center space-x-2 text-sm text-gray-500">
                            <span className="capitalize">{record.type.replace('_', ' ')}</span>
                            <span>•</span>
                            <span>{formatTimestampFromBackend(record.timestamp)}</span>
                            {record.location && (
                              <>
                                <span>•</span>
                                <MapPin className="h-3 w-3 inline" />
                              </>
                            )}
                          </div>
                          {record.comment && (
                            <div className="mt-1 p-1 bg-blue-50 rounded text-xs text-blue-800">
                              <MessageSquare className="h-3 w-3 inline mr-1" />
                              {record.comment}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex space-x-1 ml-4">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedAttendance(record);
                            setIsEditAttendanceDialogOpen(true);
                          }}
                          className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 p-1 h-auto"
                          title="Edit attendance record"
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteAttendance(record.id, record.user_name)}
                          className="text-red-600 hover:text-red-800 hover:bg-red-50 p-1 h-auto"
                          title="Delete attendance record"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {getTodayAttendance().length === 0 && (
                    <p className="text-center text-gray-500 py-8">No activity today</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        );
      case 'attendance':
        return (
          <div className="space-y-6">
            {Object.entries(getEmployeesByBranch()).map(([branch, branchEmployees]) => (
              <Card key={branch} className="glass shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Building2 className="h-5 w-5 text-indigo-600" />
                    <span>{branch}</span>
                    <span className="text-sm font-normal text-gray-500">({branchEmployees.length} employees)</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {branchEmployees.map((employee) => {
                      const todayAttendance = attendance.filter(record => 
                        record.user_id === employee.id && 
                        new Date(record.timestamp).toDateString() === new Date().toDateString()
                      );
                      const isPresent = todayAttendance.some(record => record.type === 'time_in');
                      const hasTimeOut = todayAttendance.some(record => record.type === 'time_out');
                      
                      return (
                        <div key={employee.id} className={`p-4 rounded-lg border-2 transition-colors ${
                          isPresent 
                            ? hasTimeOut 
                              ? 'bg-yellow-50 border-yellow-200' 
                              : 'bg-green-50 border-green-200'
                            : 'bg-gray-50 border-gray-200'
                        }`}>
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-medium text-gray-900">{employee.full_name}</h3>
                              <p className="text-sm text-gray-500">{employee.position || 'N/A'}</p>
                              <p className="text-xs text-gray-400">{employee.employee_id || 'No ID'}</p>
                            </div>
                            <div className={`h-3 w-3 rounded-full ${
                              isPresent 
                                ? hasTimeOut 
                                  ? 'bg-yellow-500' 
                                  : 'bg-green-500'
                                : 'bg-gray-400'
                            }`}></div>
                          </div>
                          <div className="mt-2 text-xs">
                            <span className={`inline-flex px-2 py-1 rounded-full text-xs font-medium ${
                              isPresent 
                                ? hasTimeOut 
                                  ? 'bg-yellow-100 text-yellow-800' 
                                  : 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {isPresent 
                                ? hasTimeOut 
                                  ? 'Completed' 
                                  : 'Present'
                                : 'Absent'
                              }
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        );
      case 'reports':
        return <div>Reports content will be shown here</div>;
      case 'schedules':
        return <div>Schedules content will be shown here</div>;
      case 'employees':
        return <div>Employee management content will be shown here</div>;
      default:
        return <div>Select a menu item</div>;
    }
  };

  return (
    <div className="flex h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      {/* HRIS Side Menu */}
      <div className="w-64 bg-white shadow-xl border-r border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <img 
              src="https://customer-assets.emergentagent.com/job_attendance-gps/artifacts/4z15s1ak_ISOURCE%20FINAL_LOGO.jpg"
              alt="iSOURCE Logo"
              className="h-8 w-auto object-contain"
            />
            <div>
              <h1 className="text-lg font-semibold text-gray-900">HRIS</h1>
              <p className="text-xs text-gray-500">Human Resource System</p>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-2">
          {/* Dashboard */}
          <button
            onClick={() => setActiveMenuItem('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
              activeMenuItem === 'dashboard' 
                ? 'bg-indigo-100 text-indigo-700 border-l-4 border-indigo-500' 
                : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Home className="h-4 w-4" />
            Dashboard
          </button>

          {/* HRIS Dropdown */}
          <div>
            <button
              onClick={() => setIsHRISOpen(!isHRISOpen)}
              className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors text-gray-700 hover:bg-gray-100"
            >
              <div className="flex items-center gap-3">
                <Building2 className="h-4 w-4" />
                HRIS
              </div>
              {isHRISOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            
            {isHRISOpen && (
              <div className="ml-6 mt-2 space-y-1">
                <button
                  onClick={() => setActiveMenuItem('attendance')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                    activeMenuItem === 'attendance' 
                      ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <UserCheck className="h-3 w-3" />
                  Attendance
                </button>
                <button
                  onClick={() => setActiveMenuItem('reports')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                    activeMenuItem === 'reports' 
                      ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <BarChart3 className="h-3 w-3" />
                  Reports
                </button>
                <button
                  onClick={() => setActiveMenuItem('schedules')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                    activeMenuItem === 'schedules' 
                      ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <CalendarCheck className="h-3 w-3" />
                  Schedules
                </button>
                <button
                  onClick={() => setActiveMenuItem('employees')}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                    activeMenuItem === 'employees' 
                      ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <Users className="h-3 w-3" />
                  Employees
                </button>
              </div>
            )}
          </div>
        </nav>

        {/* User Info & Logout */}
        <div className="absolute bottom-0 left-0 right-0 w-64 p-4 border-t border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">{user.full_name}</p>
              <p className="text-xs text-gray-500">Administrator</p>
            </div>
            <Button
              onClick={onLogout}
              variant="ghost"
              size="sm"
              className="text-gray-600 hover:text-gray-900"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {activeMenuItem === 'dashboard' && 'Attendance Monitoring Dashboard'}
                {activeMenuItem === 'attendance' && 'Attendance by Branch'}
                {activeMenuItem === 'reports' && 'Attendance Reports'}
                {activeMenuItem === 'schedules' && 'Employee Schedules'}
                {activeMenuItem === 'employees' && 'Employee Management'}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {activeMenuItem === 'dashboard' && 'Real-time attendance monitoring and analytics'}
                {activeMenuItem === 'attendance' && 'View active employees organized by branch'}
                {activeMenuItem === 'reports' && 'Generate and export attendance reports'}
                {activeMenuItem === 'schedules' && 'Manage employee work schedules'}
                {activeMenuItem === 'employees' && 'Manage employee accounts and information'}
              </p>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="p-6">{renderContent()}</main>
      </div>
    </div>
        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-fit lg:grid-cols-4">
            <TabsTrigger value="dashboard" className="flex items-center space-x-2">
              <LayoutDashboard className="h-4 w-4" />
              <span>Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="employees" className="flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Employees</span>
            </TabsTrigger>
            <TabsTrigger value="reports" className="flex items-center space-x-2">
              <FileText className="h-4 w-4" />
              <span>Reports</span>
            </TabsTrigger>
            <TabsTrigger value="schedule" className="flex items-center space-x-2">
              <Calendar className="h-4 w-4" />
              <span>Schedule</span>
            </TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="glass shadow-lg border-0 card-hover fade-in">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Total Employees</CardTitle>
                  <Users className="h-5 w-5 text-indigo-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-gray-900">{stats.total_employees || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Active employees</div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.1s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Present Today</CardTitle>
                  <UserCheck className="h-5 w-5 text-green-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-green-600">{stats.present_today || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    Unique employees clocked in
                    {stats.total_time_ins_today && stats.total_time_ins_today > stats.present_today && (
                      <span className="ml-1">({stats.total_time_ins_today} total check-ins)</span>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.2s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Absent Today</CardTitle>
                  <UserX className="h-5 w-5 text-red-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-600">{stats.absent_today || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Employees not checked in</div>
                </CardContent>
              </Card>

              <Card className="glass shadow-lg border-0 card-hover fade-in" style={{ animationDelay: '0.3s' }}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-gray-600">Attendance Rate</CardTitle>
                  <TrendingUp className="h-5 w-5 text-blue-600" />
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-blue-600">{stats.attendance_rate || 0}%</div>
                  <div className="text-xs text-gray-500 mt-1">
                    {stats.employees_still_in !== undefined && (
                      <span>{stats.employees_still_in} still in office</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card className="glass shadow-lg border-0 fade-in" style={{ animationDelay: '0.4s' }}>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Activity className="h-5 w-5 text-indigo-600" />
                  <span>Today's Activity</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {getTodayAttendance().slice(0, 10).map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-3 bg-white bg-opacity-50 rounded-lg hover:bg-white hover:bg-opacity-70 transition-colors">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className={`h-2 w-2 rounded-full ${record.type === 'time_in' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900">{record.user_name}</p>
                          <div className="flex items-center space-x-2 text-sm text-gray-500">
                            <span className="capitalize">{record.type.replace('_', ' ')}</span>
                            <span>•</span>
                            <span>{formatTimestampFromBackend(record.timestamp)}</span>
                            {record.location && (
                              <>
                                <span>•</span>
                                <MapPin className="h-3 w-3 inline" />
                              </>
                            )}
                          </div>
                          {record.comment && (
                            <div className="mt-1 p-1 bg-blue-50 rounded text-xs text-blue-800">
                              <MessageSquare className="h-3 w-3 inline mr-1" />
                              {record.comment}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex space-x-1 ml-4">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setSelectedAttendance(record);
                            setIsEditAttendanceDialogOpen(true);
                          }}
                          className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 p-1 h-auto"
                          title="Edit attendance record"
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteAttendance(record.id, record.user_name)}
                          className="text-red-600 hover:text-red-800 hover:bg-red-50 p-1 h-auto"
                          title="Delete attendance record"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {getTodayAttendance().length === 0 && (
                    <p className="text-center text-gray-500 py-8">No activity today</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Employees Tab */}
          <TabsContent value="employees" className="space-y-6">
            {/* Admin Accounts Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Admin Accounts</h2>
                  <p className="text-sm text-gray-600">Manage system administrators</p>
                </div>
                <Dialog open={isCreateAdminDialogOpen} onOpenChange={setIsCreateAdminDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 btn-animate">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Admin
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Admin Account</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateAdmin} className="space-y-4">
                      <div>
                        <Label htmlFor="admin_full_name">Full Name</Label>
                        <Input
                          id="admin_full_name"
                          value={newAdmin.full_name}
                          onChange={(e) => setNewAdmin({...newAdmin, full_name: e.target.value})}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="admin_email">Email</Label>
                        <Input
                          id="admin_email"
                          type="email"
                          value={newAdmin.email}
                          onChange={(e) => setNewAdmin({...newAdmin, email: e.target.value})}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="admin_password">Password</Label>
                        <Input
                          id="admin_password"
                          type="password"
                          value={newAdmin.password}
                          onChange={(e) => setNewAdmin({...newAdmin, password: e.target.value})}
                          required
                        />
                      </div>
                      <Button type="submit" className="w-full">Create Admin Account</Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

              {/* Edit Admin Dialog */}
              <Dialog open={isEditAdminDialogOpen} onOpenChange={setIsEditAdminDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Admin Account</DialogTitle>
                  </DialogHeader>
                  {selectedAdmin && (
                    <form onSubmit={handleUpdateAdmin} className="space-y-4">
                      <div>
                        <Label htmlFor="edit_admin_full_name">Full Name</Label>
                        <Input
                          id="edit_admin_full_name"
                          value={selectedAdmin.full_name}
                          onChange={(e) => setSelectedAdmin({...selectedAdmin, full_name: e.target.value})}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_admin_email">Email</Label>
                        <Input
                          id="edit_admin_email"
                          type="email"
                          value={selectedAdmin.email}
                          onChange={(e) => setSelectedAdmin({...selectedAdmin, email: e.target.value})}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_admin_password">New Password (leave blank to keep current)</Label>
                        <Input
                          id="edit_admin_password"
                          type="password"
                          placeholder="Enter new password or leave blank"
                          onChange={(e) => setSelectedAdmin({...selectedAdmin, password: e.target.value})}
                        />
                      </div>
                      
                      <div className="bg-purple-50 p-3 rounded-lg">
                        <div className="text-sm text-purple-800">
                          <p className="font-medium">⚠️ Important Notes:</p>
                          <ul className="mt-1 text-xs space-y-1">
                            <li>• Changing email will require the admin to login with the new email</li>
                            <li>• Password changes take effect immediately</li>
                            <li>• Admin will maintain full administrative privileges</li>
                          </ul>
                        </div>
                      </div>

                      <Button type="submit" className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700">
                        Update Admin Account
                      </Button>
                    </form>
                  )}
                </DialogContent>
              </Dialog>

              <Card className="glass shadow-lg border-0">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-purple-50 bg-opacity-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-purple-700 uppercase tracking-wider">Admin Name</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-purple-700 uppercase tracking-wider">Email</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-purple-700 uppercase tracking-wider">Status</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-purple-700 uppercase tracking-wider">Created</th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-purple-700 uppercase tracking-wider">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {admins.map((admin, index) => (
                          <tr key={admin.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-purple-50 bg-opacity-20'} hover:bg-purple-50 hover:bg-opacity-50 transition-colors`}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <div className="h-8 w-8 bg-gradient-to-br from-purple-600 to-indigo-600 rounded-full flex items-center justify-center mr-3">
                                  <User className="h-4 w-4 text-white" />
                                </div>
                                <div className="font-medium text-gray-900">{admin.full_name}</div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                              {admin.email}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800">
                                Administrator
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                              {new Date(admin.created_at).toLocaleDateString('en-US', {
                                timeZone: 'Asia/Taipei',
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric'
                              })}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedAdmin(admin);
                                  setIsEditAdminDialogOpen(true);
                                }}
                                className="text-purple-600 hover:text-purple-800 hover:bg-purple-50"
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteAdmin(admin.id, admin.email)}
                                className="text-red-600 hover:text-red-800 hover:bg-red-50"
                                disabled={admin.email === user.email}
                                title={admin.email === user.email ? "Cannot delete your own account" : "Delete admin account"}
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {admins.length === 0 && (
                      <div className="text-center py-8 text-gray-500">
                        No admin accounts found
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Employee Accounts Section */}
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Employee Management</h2>
                  <p className="text-sm text-gray-600">Manage employee accounts and information</p>
                </div>
                <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 btn-animate">
                      <Plus className="h-4 w-4 mr-2" />
                      Add Employee
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Employee</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateEmployee} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="full_name">Full Name</Label>
                          <Input
                            id="full_name"
                            value={newEmployee.full_name}
                            onChange={(e) => setNewEmployee({...newEmployee, full_name: e.target.value})}
                            required
                          />
                        </div>
                        <div>
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            value={newEmployee.email}
                            onChange={(e) => setNewEmployee({...newEmployee, email: e.target.value})}
                            required
                          />
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="employee_id">Employee ID</Label>
                          <Input
                            id="employee_id"
                            value={newEmployee.employee_id}
                            onChange={(e) => setNewEmployee({...newEmployee, employee_id: e.target.value})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="password">Password</Label>
                          <Input
                            id="password"
                            type="password"
                            value={newEmployee.password}
                            onChange={(e) => setNewEmployee({...newEmployee, password: e.target.value})}
                            required
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <Label htmlFor="branch">Branch</Label>
                          <Input
                            id="branch"
                            placeholder="e.g., Manila, Cebu"
                            value={newEmployee.branch}
                            onChange={(e) => setNewEmployee({...newEmployee, branch: e.target.value})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="position">Position</Label>
                          <Input
                            id="position"
                            placeholder="e.g., Software Engineer"
                            value={newEmployee.position}
                            onChange={(e) => setNewEmployee({...newEmployee, position: e.target.value})}
                          />
                        </div>
                        <div>
                          <Label htmlFor="department">Department</Label>
                          <Input
                            id="department"
                            placeholder="e.g., IT, HR, Finance"
                            value={newEmployee.department}
                            onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
                          />
                        </div>
                      </div>

                      <Button type="submit" className="w-full">Create Employee</Button>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>

            </div>

            {/* Employee Search Box */}
            <div className="mb-4">
              <div className="relative max-w-md">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <Input
                  type="text"
                  placeholder="Search employees by name, email, ID, branch, position, or department..."
                  value={employeeSearchTerm}
                  onChange={(e) => setEmployeeSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 w-full border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                />
                {employeeSearchTerm && (
                  <button
                    onClick={() => setEmployeeSearchTerm('')}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                  >
                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
              {employeeSearchTerm && (
                <p className="text-sm text-gray-600 mt-2">
                  Showing {getFilteredEmployees().length} of {employees.length} employees
                </p>
              )}
            </div>

            <Card className="glass shadow-lg border-0">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 bg-opacity-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee ID</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Branch</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Position</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {getFilteredEmployees().length > 0 ? (
                        getFilteredEmployees().map((employee, index) => (
                        <tr key={employee.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="font-medium text-gray-900">{employee.full_name}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            {employee.email}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            {employee.employee_id || 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            {employee.branch || 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            {employee.position || 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                            {employee.department || 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800">
                              Active
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedEmployee(employee);
                                setIsEditDialogOpen(true);
                              }}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteEmployee(employee.id)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </td>
                        </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="8" className="px-6 py-8 text-center">
                            <div className="flex flex-col items-center">
                              <Users className="h-12 w-12 text-gray-400 mb-4" />
                              <h3 className="text-lg font-medium text-gray-900 mb-2">
                                {employeeSearchTerm ? 'No employees found' : 'No employees yet'}
                              </h3>
                              <p className="text-gray-500">
                                {employeeSearchTerm 
                                  ? `No employees match "${employeeSearchTerm}". Try a different search term.`
                                  : 'Get started by adding your first employee.'
                                }
                              </p>
                              {employeeSearchTerm && (
                                <Button
                                  variant="outline"
                                  onClick={() => setEmployeeSearchTerm('')}
                                  className="mt-4"
                                >
                                  Clear search
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  {employees.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No employees found. Create your first employee!
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Edit Employee Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit Employee</DialogTitle>
                </DialogHeader>
                {selectedEmployee && (
                  <form onSubmit={handleUpdateEmployee} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit_full_name">Full Name</Label>
                        <Input
                          id="edit_full_name"
                          value={selectedEmployee.full_name}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, full_name: e.target.value})}
                          required
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_email">Email</Label>
                        <Input
                          id="edit_email"
                          type="email"
                          value={selectedEmployee.email}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, email: e.target.value})}
                          required
                        />
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="edit_employee_id">Employee ID</Label>
                        <Input
                          id="edit_employee_id"
                          value={selectedEmployee.employee_id || ''}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, employee_id: e.target.value})}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_password">New Password (leave blank to keep current)</Label>
                        <Input
                          id="edit_password"
                          type="password"
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, password: e.target.value})}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="edit_branch">Branch</Label>
                        <Input
                          id="edit_branch"
                          placeholder="e.g., Manila, Cebu"
                          value={selectedEmployee.branch || ''}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, branch: e.target.value})}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_position">Position</Label>
                        <Input
                          id="edit_position"
                          placeholder="e.g., Software Engineer"
                          value={selectedEmployee.position || ''}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, position: e.target.value})}
                        />
                      </div>
                      <div>
                        <Label htmlFor="edit_department">Department</Label>
                        <Input
                          id="edit_department"
                          placeholder="e.g., IT, HR, Finance"
                          value={selectedEmployee.department || ''}
                          onChange={(e) => setSelectedEmployee({...selectedEmployee, department: e.target.value})}
                        />
                      </div>
                    </div>

                    <Button type="submit" className="w-full">Update Employee</Button>
                  </form>
                )}
              </DialogContent>
            </Dialog>
          </TabsContent>

          {/* Enhanced Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
              <h2 className="text-2xl font-bold text-gray-900">Attendance Reports</h2>
              
              {/* Export Actions */}
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={printReport}
                  variant="outline"
                  className="flex items-center space-x-2"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print</span>
                </Button>
                <Button
                  onClick={exportToPDF}
                  disabled={isExporting}
                  className="flex items-center space-x-2 bg-red-600 hover:bg-red-700"
                >
                  <FileDown className="h-4 w-4" />
                  <span>{isExporting ? 'Exporting...' : 'Export PDF'}</span>
                </Button>
                <Button
                  onClick={exportToCSV}
                  disabled={isExporting}
                  className="flex items-center space-x-2 bg-green-600 hover:bg-green-700"
                >
                  <Download className="h-4 w-4" />
                  <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
                </Button>
              </div>
            </div>

            {/* Filters */}
            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Filter className="h-5 w-5 text-indigo-600" />
                  <span>Report Filters</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <Label>From Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !reportFilters.startDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {reportFilters.startDate ? 
                            format(new Date(reportFilters.startDate), "MMM dd, yyyy") : 
                            "Pick start date"
                          }
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                          mode="single"
                          selected={reportFilters.startDate ? new Date(reportFilters.startDate) : undefined}
                          onSelect={(date) => {
                            const dateStr = date ? format(date, 'yyyy-MM-dd') : '';
                            setReportFilters({...reportFilters, startDate: dateStr});
                          }}
                          disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div>
                    <Label>To Date</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className={cn(
                            "w-full justify-start text-left font-normal",
                            !reportFilters.endDate && "text-muted-foreground"
                          )}
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {reportFilters.endDate ? 
                            format(new Date(reportFilters.endDate), "MMM dd, yyyy") : 
                            "Pick end date"
                          }
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <CalendarComponent
                          mode="single"
                          selected={reportFilters.endDate ? new Date(reportFilters.endDate) : undefined}
                          onSelect={(date) => {
                            const dateStr = date ? format(date, 'yyyy-MM-dd') : '';
                            setReportFilters({...reportFilters, endDate: dateStr});
                          }}
                          disabled={(date) => 
                            date > new Date() || 
                            date < new Date("1900-01-01") ||
                            (reportFilters.startDate && date < new Date(reportFilters.startDate))
                          }
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div>
                    <Label>Branch</Label>
                    <Select
                      value={reportFilters.branch}
                      onValueChange={(value) => setReportFilters({...reportFilters, branch: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select branch" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Branches</SelectItem>
                        {getUniqueBranches().map(branch => (
                          <SelectItem key={branch} value={branch}>
                            {branch}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Employee</Label>
                    <Select
                      value={reportFilters.employeeId}
                      onValueChange={(value) => setReportFilters({...reportFilters, employeeId: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select employee" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Employees</SelectItem>
                        {employees.map(emp => (
                          <SelectItem key={emp.id} value={emp.id}>
                            {emp.full_name} ({emp.employee_id || emp.email})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label>Type</Label>
                    <Select
                      value={reportFilters.attendanceType}
                      onValueChange={(value) => setReportFilters({...reportFilters, attendanceType: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Types</SelectItem>
                        <SelectItem value="time_in">Time In</SelectItem>
                        <SelectItem value="time_out">Time Out</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="text-sm text-gray-600">
                    Showing {filteredAttendance.length} of {attendance.length} records
                  </div>
                  <Button
                    onClick={() => setReportFilters({
                      startDate: '',
                      endDate: '',
                      employeeId: 'all',
                      attendanceType: 'all',
                      branch: 'all'
                    })}
                    variant="outline"
                    size="sm"
                  >
                    Clear Filters
                  </Button>
                </div>
              </CardContent>
            </Card>
            
            {/* Report Table */}
            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Table className="h-5 w-5 text-indigo-600" />
                  <span>Attendance Records ({filteredAttendance.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div id="attendance-report-table" className="overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead className="bg-gray-50 bg-opacity-50">
                      <tr>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Time</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Comments</th>
                        <th className="border border-gray-200 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {filteredAttendance.map((record, index) => (
                        <tr key={record.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap">
                            <div className="font-medium text-gray-900">{record.user_name}</div>
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                            {employees.find(emp => emp.id === record.user_id)?.employee_id || 'N/A'}
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full capitalize ${
                              record.type === 'time_in' 
                                ? 'bg-green-100 text-green-800' 
                                : 'bg-red-100 text-red-800'
                            }`}>
                              {record.type.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                            {formatDateFromBackend(record.timestamp)}
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                            {formatTimestampFromBackend(record.timestamp)}
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap text-sm text-gray-600">
                            {record.location ? (
                              <div className="flex items-center space-x-1">
                                <MapPin className="h-3 w-3" />
                                <span className="text-xs">
                                  {record.location.latitude?.toFixed(4)}, {record.location.longitude?.toFixed(4)}
                                </span>
                              </div>
                            ) : (
                              'N/A'
                            )}
                          </td>
                          <td className="border border-gray-200 px-4 py-4 text-sm text-gray-600">
                            {record.comment ? (
                              <div className="max-w-xs">
                                <div className="flex items-start space-x-1">
                                  <MessageSquare className="h-3 w-3 text-blue-500 mt-0.5 flex-shrink-0" />
                                  <span className="text-xs text-gray-700 truncate" title={record.comment}>
                                    {record.comment}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-gray-400 text-xs">No comment</span>
                            )}
                          </td>
                          <td className="border border-gray-200 px-4 py-4 whitespace-nowrap text-sm font-medium">
                            <div className="flex space-x-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedAttendance(record);
                                  setIsEditAttendanceDialogOpen(true);
                                }}
                                className="text-blue-600 hover:text-blue-800 hover:bg-blue-50 p-1 h-auto"
                                title="Edit attendance record"
                              >
                                <Edit className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteAttendance(record.id, record.user_name)}
                                className="text-red-600 hover:text-red-800 hover:bg-red-50 p-1 h-auto"
                                title="Delete attendance record"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredAttendance.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No attendance records found for the selected filters
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedule Tab */}
          <TabsContent value="schedule" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">Schedule Management</h2>
              <Dialog open={isScheduleDialogOpen} onOpenChange={setIsScheduleDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 btn-animate">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Schedule
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Create Employee Schedule - Flexible Daily Hours</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreateSchedule} className="space-y-6">
                    <div>
                      <Label htmlFor="schedule_employee">Employee</Label>
                      <Select
                        value={newSchedule.user_id}
                        onValueChange={(value) => setNewSchedule({...newSchedule, user_id: value})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select employee" />
                        </SelectTrigger>
                        <SelectContent>
                          {employees.map(emp => (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.full_name} ({emp.employee_id || emp.email})
                              {(emp.position || emp.department) && (
                                <span className="text-xs text-gray-500 ml-2">
                                  {emp.position && emp.department ? `${emp.position} - ${emp.department}` : (emp.position || emp.department)}
                                </span>
                              )}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div>
                      <Label className="text-base font-semibold">Weekly Schedule Configuration</Label>
                      <p className="text-sm text-gray-600 mb-4">Set different work hours for each day or disable days off</p>
                      
                      <div className="space-y-4">
                        {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => (
                          <div key={day} className="flex items-center space-x-4 p-3 border border-gray-200 rounded-lg">
                            <div className="w-20">
                              <label className="flex items-center space-x-2">
                                <input
                                  type="checkbox"
                                  checked={newSchedule.schedule_data[day].enabled}
                                  onChange={(e) => setNewSchedule({
                                    ...newSchedule,
                                    schedule_data: {
                                      ...newSchedule.schedule_data,
                                      [day]: {
                                        ...newSchedule.schedule_data[day],
                                        enabled: e.target.checked
                                      }
                                    }
                                  })}
                                  className="rounded border-gray-300"
                                />
                                <span className={`text-sm font-medium ${
                                  newSchedule.schedule_data[day].enabled ? 'text-gray-900' : 'text-gray-400'
                                }`}>
                                  {day}
                                </span>
                              </label>
                            </div>
                            
                            {newSchedule.schedule_data[day].enabled && (
                              <div className="flex items-center space-x-3 flex-1">
                                <div>
                                  <Label className="text-xs">Start Time</Label>
                                  <Input
                                    type="time"
                                    value={newSchedule.schedule_data[day].start_time}
                                    onChange={(e) => setNewSchedule({
                                      ...newSchedule,
                                      schedule_data: {
                                        ...newSchedule.schedule_data,
                                        [day]: {
                                          ...newSchedule.schedule_data[day],
                                          start_time: e.target.value
                                        }
                                      }
                                    })}
                                    className="w-24 text-sm"
                                  />
                                </div>
                                <div className="text-gray-400">to</div>
                                <div>
                                  <Label className="text-xs">End Time</Label>
                                  <Input
                                    type="time"
                                    value={newSchedule.schedule_data[day].end_time}
                                    onChange={(e) => setNewSchedule({
                                      ...newSchedule,
                                      schedule_data: {
                                        ...newSchedule.schedule_data,
                                        [day]: {
                                          ...newSchedule.schedule_data[day],
                                          end_time: e.target.value
                                        }
                                      }
                                    })}
                                    className="w-24 text-sm"
                                  />
                                </div>
                                <div className="text-xs text-gray-500 ml-4">
                                  {(() => {
                                    const start = newSchedule.schedule_data[day].start_time.split(':');
                                    const end = newSchedule.schedule_data[day].end_time.split(':');
                                    const startMinutes = parseInt(start[0]) * 60 + parseInt(start[1]);
                                    const endMinutes = parseInt(end[0]) * 60 + parseInt(end[1]);
                                    const totalMinutes = endMinutes - startMinutes;
                                    const hours = Math.floor(totalMinutes / 60);
                                    const minutes = totalMinutes % 60;
                                    return `(${hours}h${minutes > 0 ? ` ${minutes}m` : ''})`;
                                  })()}
                                </div>
                              </div>
                            )}
                            
                            {!newSchedule.schedule_data[day].enabled && (
                              <div className="flex-1 text-sm text-gray-400 italic">
                                Day off
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                      
                      {/* Quick Actions */}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const mondayToFriday = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
                            setNewSchedule({
                              ...newSchedule,
                              schedule_data: {
                                ...newSchedule.schedule_data,
                                ...Object.keys(newSchedule.schedule_data).reduce((acc, day) => {
                                  acc[day] = {
                                    ...newSchedule.schedule_data[day],
                                    enabled: mondayToFriday.includes(day)
                                  };
                                  return acc;
                                }, {})
                              }
                            });
                          }}
                        >
                          Mon-Fri Only
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setNewSchedule({
                              ...newSchedule,
                              schedule_data: Object.keys(newSchedule.schedule_data).reduce((acc, day) => {
                                acc[day] = {
                                  ...newSchedule.schedule_data[day],
                                  enabled: true
                                };
                                return acc;
                              }, {})
                            });
                          }}
                        >
                          Enable All Days
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setNewSchedule({
                              ...newSchedule,
                              schedule_data: Object.keys(newSchedule.schedule_data).reduce((acc, day) => {
                                acc[day] = {
                                  start_time: '09:00',
                                  end_time: ['Saturday', 'Sunday'].includes(day) ? '13:00' : '17:00',
                                  enabled: !['Saturday', 'Sunday'].includes(day)
                                };
                                return acc;
                              }, {})
                            });
                          }}
                        >
                          Reset to Default
                        </Button>
                      </div>
                    </div>

                    <Button 
                      type="submit" 
                      className="w-full" 
                      disabled={!newSchedule.user_id || !Object.values(newSchedule.schedule_data).some(day => day.enabled)}
                    >
                      Create Schedule
                    </Button>
                  </form>
                </DialogContent>
              </Dialog>

              {/* Edit Attendance Dialog */}
              <Dialog open={isEditAttendanceDialogOpen} onOpenChange={setIsEditAttendanceDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Attendance Record</DialogTitle>
                  </DialogHeader>
                  {selectedAttendance && (
                    <form onSubmit={handleUpdateAttendance} className="space-y-4">
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Employee</Label>
                        <div className="p-2 bg-gray-50 rounded-md">
                          <span className="font-medium text-gray-900">{selectedAttendance.user_name}</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="edit_attendance_type">Type</Label>
                          <Select
                            value={selectedAttendance.type}
                            onValueChange={(value) => setSelectedAttendance({...selectedAttendance, type: value})}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select type" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="time_in">Time In</SelectItem>
                              <SelectItem value="time_out">Time Out</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="edit_attendance_date">Date & Time</Label>
                          <div className="p-2 bg-gray-50 rounded-md text-sm text-gray-600">
                            {formatDateFromBackend(selectedAttendance.timestamp)} {formatTimestampFromBackend(selectedAttendance.timestamp)}
                          </div>
                        </div>
                      </div>

                      <div>
                        <Label htmlFor="edit_attendance_comment">Comment</Label>
                        <Input
                          id="edit_attendance_comment"
                          placeholder="Add or edit comment"
                          value={selectedAttendance.comment || ''}
                          onChange={(e) => setSelectedAttendance({...selectedAttendance, comment: e.target.value})}
                        />
                      </div>

                      {selectedAttendance.location && (
                        <div>
                          <Label className="text-sm font-medium text-gray-700">Location</Label>
                          <div className="p-2 bg-gray-50 rounded-md text-sm">
                            <div className="flex items-center space-x-2">
                              <MapPin className="h-4 w-4 text-gray-400" />
                              <span>
                                Lat: {selectedAttendance.location.latitude?.toFixed(6)}, 
                                Lng: {selectedAttendance.location.longitude?.toFixed(6)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      <div className="bg-blue-50 p-3 rounded-lg">
                        <div className="text-sm text-blue-800">
                          <p className="font-medium">📝 Editing Notes:</p>
                          <ul className="mt-1 text-xs space-y-1">
                            <li>• Only attendance type and comment can be modified</li>
                            <li>• Date, time, and location are preserved from original entry</li>
                            <li>• Changes will be reflected in all reports immediately</li>
                          </ul>
                        </div>
                      </div>

                      <Button type="submit" className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700">
                        Update Attendance Record
                      </Button>
                    </form>
                  )}
                </DialogContent>
              </Dialog>
            </div>
            
            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Calendar className="h-5 w-5 text-indigo-600" />
                  <span>Employee Schedules ({schedules.length})</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 bg-opacity-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Weekly Schedule</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Work Days</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {schedules.map((schedule, index) => {
                        const enabledDays = Object.entries(schedule.schedule_data || {})
                          .filter(([day, data]) => data.enabled)
                          .map(([day, data]) => ({ day, ...data }));
                        
                        const uniqueTimeSlots = [...new Set(enabledDays.map(d => `${d.start_time}-${d.end_time}`))];
                        
                        return (
                          <tr key={schedule.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="font-medium text-gray-900">{schedule.user_name}</div>
                              <div className="text-sm text-gray-500">
                                {employees.find(emp => emp.id === schedule.user_id)?.employee_id || 'N/A'}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="space-y-1 max-w-xs">
                                {uniqueTimeSlots.length === 1 ? (
                                  <div className="flex items-center space-x-1">
                                    <Clock className="h-4 w-4 text-gray-400" />
                                    <span className="text-sm">{uniqueTimeSlots[0]}</span>
                                  </div>
                                ) : (
                                  <div className="text-xs space-y-1">
                                    {enabledDays.slice(0, 3).map((dayData, idx) => (
                                      <div key={idx} className="flex justify-between">
                                        <span className="text-gray-600">{dayData.day.substr(0, 3)}:</span>
                                        <span className="text-gray-800">{dayData.start_time}-{dayData.end_time}</span>
                                      </div>
                                    ))}
                                    {enabledDays.length > 3 && (
                                      <div className="text-gray-500 italic">+{enabledDays.length - 3} more...</div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <div className="flex flex-wrap gap-1 max-w-xs">
                                {enabledDays.map((dayData, idx) => (
                                  <span key={idx} className="inline-flex px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                                    {dayData.day.substr(0, 3)}
                                  </span>
                                ))}
                                {enabledDays.length === 0 && (
                                  <span className="text-xs text-gray-400">No work days</span>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                              {formatDateFromBackend(schedule.created_at)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleDeleteSchedule(schedule.id)}
                                className="text-red-600 hover:text-red-800"
                              >
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {schedules.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No schedules created. Create your first employee schedule!
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AdminDashboard;