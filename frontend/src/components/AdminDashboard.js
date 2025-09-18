import React, { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { Calendar as CalendarComponent } from './ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { 
  Home,
  Building2,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  BarChart3,
  CalendarCheck,
  Users, 
  FileText, 
  Calendar, 
  Clock,
  LogOut, 
  Plus, 
  Edit, 
  Trash2,
  UserCheck,
  Download,
  Printer,
  Filter,
  CalendarIcon,
  FileDown,
  Settings
} from 'lucide-react';
import { toast } from 'sonner';
import PhotoModal from './PhotoModal';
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
  
  // Payroll Side Menu State
  const [isPayrollOpen, setIsPayrollOpen] = useState(false);
  
  const [stats, setStats] = useState({});
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isEditAdminDialogOpen, setIsEditAdminDialogOpen] = useState(false);
  const [isCreateAdminDialogOpen, setIsCreateAdminDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedAdmin, setSelectedAdmin] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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

  // Reports filters and pagination state
  const [reportFilters, setReportFilters] = useState({
    startDate: '',
    endDate: '',
    employeeId: 'all',
    attendanceType: 'all',
    branch: 'all',
    status: 'all'
  });
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [isExporting, setIsExporting] = useState(false);

  // Dialog states for attendance editing
  const [isEditAttendanceDialogOpen, setIsEditAttendanceDialogOpen] = useState(false);
  const [selectedAttendance, setSelectedAttendance] = useState(null);

  // Branch Schedule states
  const [branchSchedules, setBranchSchedules] = useState([]);
  const [isCreateBranchScheduleDialogOpen, setIsCreateBranchScheduleDialogOpen] = useState(false);
  const [isEditBranchScheduleDialogOpen, setIsEditBranchScheduleDialogOpen] = useState(false);
  const [selectedBranchSchedule, setSelectedBranchSchedule] = useState(null);
  const [newBranchSchedule, setNewBranchSchedule] = useState({
    branch_name: '',
    start_time: '09:00',
    end_time: '17:00'
  });
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [selectedPhotoRecord, setSelectedPhotoRecord] = useState(null);
  
  // State for comment details modal
  const [selectedCommentRecord, setSelectedCommentRecord] = useState(null);
  const [isCommentModalOpen, setIsCommentModalOpen] = useState(false);

  // Export functions
  const exportToCSV = () => {
    if (filteredAttendance.length === 0) {
      toast.error('No data to export');
      return;
    }

    const headers = [
      'Date', 'Time', 'Employee', 'Branch', 'Type', 'Status', 'Location', 'Comments'
    ];

    const csvData = filteredAttendance.map(record => [
      formatDateFromBackend(record.timestamp),
      formatTimestampFromBackend(record.timestamp),
      record.user_name,
      record.user_branch || 'N/A',
      record.type.replace('_', ' ').toUpperCase(),
      record.status?.toUpperCase() || 'N/A',
      record.location ? `${record.location.address || 'Unknown Address'}` : 'No Location',
      record.comment || 'No Comments'
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `attendance_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('CSV exported successfully');
  };

  const exportToPDF = async () => {
    if (filteredAttendance.length === 0) {
      toast.error('No data to export');
      return;
    }

    setIsExporting(true);
    try {
      const pdf = new jsPDF('l', 'mm', 'a4'); // landscape orientation
      
      // Title
      pdf.setFontSize(18);
      pdf.text('Attendance Report', 20, 20);
      
      // Date range
      pdf.setFontSize(12);
      let dateRangeText = 'Date Range: ';
      if (reportFilters.startDate && reportFilters.endDate) {
        dateRangeText += `${format(new Date(reportFilters.startDate), 'MMM dd, yyyy')} - ${format(new Date(reportFilters.endDate), 'MMM dd, yyyy')}`;
      } else {
        dateRangeText += 'All dates';
      }
      pdf.text(dateRangeText, 20, 30);
      
      // Table headers
      const headers = ['Date', 'Time', 'Employee', 'Type', 'Status', 'Location', 'Comments'];
      let yPosition = 45;
      
      // Header row
      pdf.setFontSize(10);
      pdf.setFont(undefined, 'bold');
      let xPosition = 20;
      const colWidths = [25, 20, 40, 20, 25, 50, 80];
      
      headers.forEach((header, index) => {
        pdf.text(header, xPosition, yPosition);
        xPosition += colWidths[index];
      });
      
      // Data rows
      pdf.setFont(undefined, 'normal');
      yPosition += 10;
      
      filteredAttendance.forEach((record, index) => {
        if (yPosition > 180) { // New page if needed
          pdf.addPage();
          yPosition = 20;
        }
        
        xPosition = 20;
        const rowData = [
          formatDateFromBackend(record.timestamp),
          formatTimestampFromBackend(record.timestamp),
          record.user_name.substring(0, 15), // Truncate long names
          record.type.replace('_', ' ').toUpperCase(),
          record.status?.toUpperCase() || 'N/A',
          record.location?.address?.substring(0, 20) || 'No Location',
          record.comment?.substring(0, 30) || 'No Comments'
        ];
        
        rowData.forEach((cell, cellIndex) => {
          pdf.text(cell.toString(), xPosition, yPosition);
          xPosition += colWidths[cellIndex];
        });
        
        yPosition += 8;
      });
      
      pdf.save(`attendance_report_${new Date().toISOString().split('T')[0]}.pdf`);
      toast.success('PDF exported successfully');
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error('Failed to export PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const printReport = () => {
    if (filteredAttendance.length === 0) {
      toast.error('No data to print');
      return;
    }

    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <html>
        <head>
          <title>Attendance Report</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { color: #333; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            th { background-color: #f2f2f2; font-weight: bold; }
            tr:nth-child(even) { background-color: #f9f9f9; }
            .status { padding: 2px 6px; border-radius: 3px; font-size: 12px; }
            .status-late { background-color: #fed7d7; color: #c53030; }
            .status-on-time { background-color: #c6f6d5; color: #276749; }
            .status-undertime { background-color: #fef5e7; color: #744210; }
            @media print { 
              body { margin: 0; } 
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <h1>iSource Suites - Attendance Report</h1>
          <p><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
          ${reportFilters.startDate && reportFilters.endDate ? 
            `<p><strong>Date Range:</strong> ${format(new Date(reportFilters.startDate), 'MMM dd, yyyy')} - ${format(new Date(reportFilters.endDate), 'MMM dd, yyyy')}</p>` : 
            '<p><strong>Date Range:</strong> All dates</p>'
          }
          <p><strong>Total Records:</strong> ${filteredAttendance.length}</p>
          
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Employee</th>
                <th>Branch</th>
                <th>Type</th>
                <th>Status</th>
                <th>Location</th>
                <th>Comments</th>
              </tr>
            </thead>
            <tbody>
              ${filteredAttendance.map(record => `
                <tr>
                  <td>${formatDateFromBackend(record.timestamp)}</td>
                  <td>${formatTimestampFromBackend(record.timestamp)}</td>
                  <td>${record.user_name}</td>
                  <td>${record.user_branch || 'N/A'}</td>
                  <td>${record.type.replace('_', ' ').toUpperCase()}</td>
                  <td>
                    <span class="status status-${record.status || 'default'}">
                      ${record.status?.toUpperCase() || 'N/A'}
                    </span>
                  </td>
                  <td>${record.location?.address || 'No Location'}</td>
                  <td>${record.comment || 'No Comments'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };
  
  // Payroll States
  const [payrollEmployees, setPayrollEmployees] = useState([]);
  const [payrollStats, setPayrollStats] = useState({
    total_payroll_employees: 0,
    active_employees: 0,
    minimum_wage_employees: 0,
    above_minimum_wage_employees: 0,
    total_monthly_payroll: 0,
    average_salary: 0
  });
  const [searchEmployeeQuery, setSearchEmployeeQuery] = useState('');
  const [selectedHRISEmployee, setSelectedHRISEmployee] = useState(null);
  const [showTaxInfoModal, setShowTaxInfoModal] = useState(false);
  const [showPhilHealthInfoModal, setShowPhilHealthInfoModal] = useState(false);
  const [showHDMFInfoModal, setShowHDMFInfoModal] = useState(false);
  const [showSSSInfoModal, setShowSSSInfoModal] = useState(false);
  const [editingPayrollEmployee, setEditingPayrollEmployee] = useState(null);
  const [isEditPayrollDialogOpen, setIsEditPayrollDialogOpen] = useState(false);
  const [payrollData, setPayrollData] = useState({
    employee_id: '',
    salary: '',
    is_minimum_wage: false,
    tax_enabled: true, // Tax is enabled by default
    leave_credits: '',
    allowances: {
      mf: '',
      gas_allowance: '',
      load_allowance: '',
      housing_allowance: ''
    },
    deductions: {
      sss: false,
      phic: false,
      hdmf: false
    }
  });
  const [payrollAttendanceFilters, setPayrollAttendanceFilters] = useState({
    name: '',
    start_date: '',
    end_date: '',
    type: 'all',
    branch: 'all'
  });
  const [payrollAttendanceData, setPayrollAttendanceData] = useState([]);
  const [payrollAttendanceAnalytics, setPayrollAttendanceAnalytics] = useState({
    total_employees: 0,
    days_present: 0,
    days_absent: 0,
    total_minutes_late: 0,
    total_minutes_undertime: 0,
    working_days: 0,
    total_gross_pay: 0,
    daily_rate: 0
  });
  const [isLoadingPayrollAttendance, setIsLoadingPayrollAttendance] = useState(false);
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);
  const [dailyRateFormula, setDailyRateFormula] = useState(null); // '313' or '261'
  const [calculatedDailyRate, setCalculatedDailyRate] = useState(0);
  
  // New Employee Modal state
  const [isNewEmployeeModalOpen, setIsNewEmployeeModalOpen] = useState(false);
  
  // Employee Running Status states
  const [employeeStatusFilters, setEmployeeStatusFilters] = useState({
    employee_query: ''
  });
  const [selectedStatusEmployee, setSelectedStatusEmployee] = useState(null);
  const [employeeRunningStats, setEmployeeRunningStats] = useState({
    present_days: 0,
    absent_days: 0,
    total_lates: 0,
    total_undertime: 0,
    total_deductions: 0,
    net_salary: 0
  });

  // Payslip Modal states
  const [selectedPayslipEmployee, setSelectedPayslipEmployee] = useState(null);
  const [payrollEmployeeData, setPayrollEmployeeData] = useState(null);
  const [payslipDeductions, setPayslipDeductions] = useState({
    sss: true,
    phic: true,
    hdmf: true,
    tax: true
  });
  const [calculatedPayslip, setCalculatedPayslip] = useState({
    basicSalary: 0,
    dailyRate: 0,
    hourlyRate: 0,
    allowances: {
      mf: 0,
      gas_allowance: 0,
      load_allowance: 0,
      housing_allowance: 0
    },
    deductions: {
      sss: 0,
      phic: 0,
      hdmf: 0,
      tax: 0,
      late: 0,
      undertime: 0
    },
    grossPay: 0,
    totalDeductions: 0,
    netPay: 0
  });

  useEffect(() => {
    fetchEmployees();
    // Only fetch admins if user is super admin
    if (user.is_super_admin) {
      fetchAdmins();
    }
    fetchAttendance();
    fetchStats();
    fetchBranchSchedules();
    fetchPayrollEmployees();
    fetchPayrollStats();
  }, [user.is_super_admin]);

  // Effect to recalculate deductions when toggles change
  useEffect(() => {
    if (payrollEmployeeData && selectedPayslipEmployee) {
      recalculateDeductions();
    }
  }, [payslipDeductions]);

  // SSS Bracket Calculation Function
  const calculateSSSDeduction = (grossSalary) => {
    const brackets = [
      { min: 0, max: 4249.99, deduction: 180.00 },
      { min: 4250, max: 4749.99, deduction: 202.50 },
      { min: 4750, max: 5249.99, deduction: 225.00 },
      { min: 5250, max: 5749.99, deduction: 247.50 },
      { min: 5750, max: 6249.99, deduction: 270.00 },
      { min: 6250, max: 6749.99, deduction: 292.50 },
      { min: 6750, max: 7249.99, deduction: 315.00 },
      { min: 7250, max: 7749.99, deduction: 337.50 },
      { min: 7750, max: 8249.99, deduction: 360.00 },
      { min: 8250, max: 8749.99, deduction: 382.50 },
      { min: 8750, max: 9249.99, deduction: 405.00 },
      { min: 9250, max: 9749.99, deduction: 427.50 },
      { min: 9750, max: 10249.99, deduction: 450.00 },
      { min: 10250, max: 10749.99, deduction: 472.50 },
      { min: 10750, max: 11249.99, deduction: 495.00 },
      { min: 11250, max: 11749.99, deduction: 517.50 },
      { min: 11750, max: 12249.99, deduction: 540.00 },
      { min: 12250, max: 12749.99, deduction: 562.50 },
      { min: 12750, max: 13249.99, deduction: 585.00 },
      { min: 13250, max: 13749.99, deduction: 607.50 },
      { min: 13750, max: 14249.99, deduction: 630.00 },
      { min: 14250, max: 14749.99, deduction: 652.50 },
      { min: 14750, max: 15249.99, deduction: 675.00 },
      { min: 15250, max: 15749.99, deduction: 697.50 },
      { min: 15750, max: 16249.99, deduction: 720.00 },
      { min: 16250, max: 16749.99, deduction: 742.50 },
      { min: 16750, max: 17249.99, deduction: 765.00 },
      { min: 17250, max: 17749.99, deduction: 787.50 },
      { min: 17750, max: 18249.99, deduction: 810.00 },
      { min: 18250, max: 18749.99, deduction: 832.50 },
      { min: 18750, max: 19249.99, deduction: 855.00 },
      { min: 19250, max: 19749.99, deduction: 877.50 },
      { min: 19750, max: 20249.99, deduction: 900.00 },
      { min: 20250, max: 20749.99, deduction: 922.50 },
      { min: 20750, max: 21249.99, deduction: 945.00 },
      { min: 21250, max: 21749.99, deduction: 967.50 },
      { min: 21750, max: 22249.99, deduction: 990.00 },
      { min: 22250, max: 22749.99, deduction: 1012.50 },
      { min: 22750, max: 23249.99, deduction: 1035.00 },
      { min: 23250, max: 23749.99, deduction: 1057.50 },
      { min: 23750, max: 24249.99, deduction: 1080.00 },
      { min: 24250, max: 24749.99, deduction: 1102.50 },
      { min: 24750, max: 25249.99, deduction: 1125.00 },
      { min: 25250, max: 25749.99, deduction: 1147.50 },
      { min: 25750, max: 26249.99, deduction: 1170.00 },
      { min: 26250, max: 26749.99, deduction: 1192.50 },
      { min: 26750, max: 27249.99, deduction: 1215.00 },
      { min: 27250, max: 27749.99, deduction: 1237.50 },
      { min: 27750, max: 28249.99, deduction: 1260.00 },
      { min: 28250, max: 28749.99, deduction: 1282.50 },
      { min: 28750, max: 29249.99, deduction: 1305.00 },
      { min: 29250, max: 29749.99, deduction: 1327.50 },
      { min: 29750, max: 30249.99, deduction: 1350.00 },
      { min: 30250, max: 30749.99, deduction: 1372.50 },
      { min: 30750, max: 31249.99, deduction: 1395.00 },
      { min: 31250, max: 31749.99, deduction: 1417.50 },
      { min: 31750, max: 32249.99, deduction: 1440.00 },
      { min: 32250, max: 32749.99, deduction: 1462.50 },
      { min: 32750, max: 33249.99, deduction: 1485.00 },
      { min: 33250, max: 33749.99, deduction: 1507.50 },
      { min: 33750, max: 34249.99, deduction: 1530.00 },
      { min: 34250, max: 34749.99, deduction: 1552.50 },
      { min: 34750, max: 35249.99, deduction: 1575.00 },
      { min: 35250, max: Infinity, deduction: 1597.50 }
    ];

    for (let bracket of brackets) {
      if (grossSalary >= bracket.min && grossSalary <= bracket.max) {
        return bracket.deduction;
      }
    }
    return 0;
  };

  const recalculateDeductions = () => {
    if (!payrollEmployeeData) return;

    const dailyRate = calculatedPayslip.dailyRate;
    const hourlyRate = calculatedPayslip.hourlyRate;
    
    // Get present days for this employee from analytics
    const presentDays = payrollAttendanceAnalytics.days_present;
    const grossPay = dailyRate * presentDays; // Gross pay = daily rate × days present (no allowances)

    // Recalculate government deductions based on current toggle states and correct formulas
    let sssDeduction = 0;
    let phicDeduction = 0;
    let hdmfDeduction = 0;
    let taxDeduction = 0;

    if (payslipDeductions.sss) {
      // SSS calculation using bracket system with gross salary
      sssDeduction = calculateSSSDeduction(grossPay);
    }

    if (payslipDeductions.phic) {
      // PhilHealth = (gross salary × 0.05) ÷ 2
      phicDeduction = (grossPay * 0.05) / 2;
    }

    if (payslipDeductions.hdmf) {
      // HDMF = fixed ₱200 deduction
      hdmfDeduction = 200;
    }

    if (payslipDeductions.tax && !payrollEmployeeData.is_minimum_wage) {
      // Keep existing tax calculation for now
      const taxableIncome = grossPay - sssDeduction - phicDeduction - hdmfDeduction;
      if (taxableIncome > 20833) {
        taxDeduction = (taxableIncome - 20833) * 0.20;
      }
    }

    // Calculate late and undertime deductions with correct formulas
    const lateDeduction = (hourlyRate / 60) * payrollAttendanceAnalytics.total_minutes_late;
    const undertimeDeduction = (hourlyRate / 60) * payrollAttendanceAnalytics.total_minutes_undertime;

    const updatedDeductions = {
      sss: sssDeduction,
      phic: phicDeduction,
      hdmf: hdmfDeduction,
      tax: taxDeduction,
      late: lateDeduction,
      undertime: undertimeDeduction
    };

    const totalDeductions = Object.values(updatedDeductions).reduce((sum, val) => sum + val, 0);
    const netPay = grossPay - totalDeductions;

    setCalculatedPayslip({
      ...calculatedPayslip,
      grossPay: grossPay, // Update gross pay to exclude allowances
      deductions: updatedDeductions,
      totalDeductions,
      netPay: Math.max(0, netPay)
    });
  };

  const fetchAndCalculatePayslip = async () => {
    if (!payrollAttendanceFilters.name.trim()) {
      toast.error('Please enter an employee name or ID');
      return;
    }

    try {
      // Find employee from HRIS database
      const matchedEmployee = employees.find(emp => 
        emp.full_name?.toLowerCase().includes(payrollAttendanceFilters.name.toLowerCase()) ||
        emp.employee_id?.toLowerCase().includes(payrollAttendanceFilters.name.toLowerCase())
      );

      if (!matchedEmployee) {
        toast.error('Employee not found in HRIS database');
        return;
      }

      // Find corresponding payroll employee
      const payrollEmployee = payrollEmployees.find(emp => emp.employee_id === matchedEmployee.id);
      
      if (!payrollEmployee) {
        toast.error('Employee not found in payroll database');
        return;
      }

      setSelectedPayslipEmployee(matchedEmployee);
      setPayrollEmployeeData(payrollEmployee);

      // Set deduction toggles based on payroll employee settings
      setPayslipDeductions({
        sss: payrollEmployee.deductions?.sss || false,
        phic: payrollEmployee.deductions?.phic || false,
        hdmf: payrollEmployee.deductions?.hdmf || false,
        tax: payrollEmployee.tax_enabled || false
      });

      // Calculate payslip data
      const basicSalary = parseFloat(payrollEmployee.salary) || 0;
      const dailyRate = (basicSalary * 12) / 313; // Using 313 formula as default
      const hourlyRate = dailyRate / 8;

      // Get allowances (for display only, not included in gross pay)
      const allowances = {
        mf: parseFloat(payrollEmployee.allowances?.mf) || 0,
        gas_allowance: parseFloat(payrollEmployee.allowances?.gas_allowance) || 0,
        load_allowance: parseFloat(payrollEmployee.allowances?.load_allowance) || 0,
        housing_allowance: parseFloat(payrollEmployee.allowances?.housing_allowance) || 0
      };

      // Get present days for this employee from analytics
      const presentDays = payrollAttendanceAnalytics.days_present;
      
      // Calculate gross pay = daily rate × days present (no allowances)
      const grossPay = dailyRate * presentDays;

      // Calculate government deductions with correct formulas
      let sssDeduction = 0;
      let phicDeduction = 0;
      let hdmfDeduction = 0;
      let taxDeduction = 0;

      if (payslipDeductions.sss) {
        // SSS calculation using bracket system with gross salary
        sssDeduction = calculateSSSDeduction(grossPay);
      }

      if (payslipDeductions.phic) {
        // PhilHealth = (gross salary × 0.05) ÷ 2
        phicDeduction = (grossPay * 0.05) / 2;
      }

      if (payslipDeductions.hdmf) {
        // HDMF = fixed ₱200 deduction
        hdmfDeduction = 200;
      }

      if (payslipDeductions.tax && !payrollEmployee.is_minimum_wage) {
        // Simplified tax calculation (should be improved with proper tax brackets)
        const taxableIncome = grossPay - sssDeduction - phicDeduction - hdmfDeduction;
        if (taxableIncome > 20833) {
          taxDeduction = (taxableIncome - 20833) * 0.20;
        }
      }

      // Calculate late and undertime deductions with correct formulas
      const lateDeduction = (hourlyRate / 60) * payrollAttendanceAnalytics.total_minutes_late;
      const undertimeDeduction = (hourlyRate / 60) * payrollAttendanceAnalytics.total_minutes_undertime;

      const deductions = {
        sss: sssDeduction,
        phic: phicDeduction,
        hdmf: hdmfDeduction,
        tax: taxDeduction,
        late: lateDeduction,
        undertime: undertimeDeduction
      };

      const totalDeductions = Object.values(deductions).reduce((sum, val) => sum + val, 0);
      const netPay = grossPay - totalDeductions;

      setCalculatedPayslip({
        basicSalary,
        dailyRate,
        hourlyRate,
        allowances,
        deductions,
        grossPay,
        totalDeductions,
        netPay: Math.max(0, netPay)
      });

      toast.success('Payslip calculated successfully');
    } catch (error) {
      console.error('Error calculating payslip:', error);
      toast.error('Failed to calculate payslip');
    }
  };

  const calculateEmployeeRunningStats = async (employee) => {
    if (!employee) return;
    
    try {
      // Get all-time attendance records for this employee
      const attendanceResponse = await axiosInstance.get('/attendance');
      const allAttendanceRecords = attendanceResponse.data;
      
      // Filter records for selected employee
      const employeeRecords = allAttendanceRecords.filter(record => 
        record.user_id === employee.id
      );
      
      // Get payroll employee data for salary information
      const payrollResponse = await axiosInstance.get('/payroll/employees');
      const payrollEmployees = payrollResponse.data;
      const payrollEmployee = payrollEmployees.find(emp => emp.employee_id === employee.id);
      
      // Group records by date to count present/absent days
      const recordsByDate = {};
      let totalLateMinutes = 0;
      let totalUndertimeMinutes = 0;
      
      employeeRecords.forEach(record => {
        const recordDate = record.timestamp ? record.timestamp.split('T')[0] : null;
        if (!recordDate) return;
        
        if (!recordsByDate[recordDate]) {
          recordsByDate[recordDate] = { present: false, late: 0, undertime: 0 };
        }
        
        // Mark as present if there's a time_in record
        if (record.type === 'time_in') {
          recordsByDate[recordDate].present = true;
          
          // Extract late minutes from status_message if available
          if (record.status === 'late' && record.status_message) {
            const lateMatch = record.status_message.match(/Late by (\d+) hours? (\d+) minutes?/);
            if (lateMatch) {
              const hours = parseInt(lateMatch[1]) || 0;
              const minutes = parseInt(lateMatch[2]) || 0;
              const totalMinutes = hours * 60 + minutes;
              recordsByDate[recordDate].late = totalMinutes;
              totalLateMinutes += totalMinutes;
            }
          }
        }
        
        // Extract undertime minutes from status_message if available
        if (record.type === 'time_out' && record.status === 'undertime' && record.status_message) {
          const undertimeMatch = record.status_message.match(/Undertime by (\d+) hours? (\d+) minutes?/);
          if (undertimeMatch) {
            const hours = parseInt(undertimeMatch[1]) || 0;
            const minutes = parseInt(undertimeMatch[2]) || 0;
            const totalMinutes = hours * 60 + minutes;
            recordsByDate[recordDate].undertime = totalMinutes;
            totalUndertimeMinutes += totalMinutes;
          }
        }
      });
      
      // Calculate stats
      const presentDays = Object.values(recordsByDate).filter(day => day.present).length;
      const totalDays = Object.keys(recordsByDate).length;
      const absentDays = Math.max(0, totalDays - presentDays); // Simple calculation, could be enhanced
      
      // Calculate deductions if payroll employee exists
      let totalDeductions = 0;
      let netSalary = 0;
      
      if (payrollEmployee) {
        const monthlySalary = parseFloat(payrollEmployee.salary) || 0;
        const dailyRate = (monthlySalary * 12) / 313; // Using 313 formula as default
        
        // Calculate late/undertime deductions
        const lateDeductions = (totalLateMinutes * dailyRate) / (8 * 60); // per minute deduction
        const undertimeDeductions = (totalUndertimeMinutes * dailyRate) / (8 * 60);
        
        // Add government deductions (sample calculation)
        let governmentDeductions = 0;
        if (payrollEmployee.deductions?.sss) governmentDeductions += monthlySalary * 0.045; // 4.5% SSS
        if (payrollEmployee.deductions?.phic) governmentDeductions += Math.min(monthlySalary * 0.05, 5000); // PhilHealth
        if (payrollEmployee.deductions?.hdmf) governmentDeductions += 100; // HDMF fixed
        if (payrollEmployee.tax_enabled && !payrollEmployee.is_minimum_wage) {
          governmentDeductions += monthlySalary * 0.1; // Simplified tax calculation
        }
        
        totalDeductions = lateDeductions + undertimeDeductions + governmentDeductions;
        netSalary = monthlySalary - totalDeductions;
      }
      
      setEmployeeRunningStats({
        present_days: presentDays,
        absent_days: absentDays,
        total_lates: totalLateMinutes,
        total_undertime: totalUndertimeMinutes,
        total_deductions: totalDeductions,
        net_salary: Math.max(0, netSalary)
      });
      
    } catch (error) {
      console.error('Error calculating employee running stats:', error);
      toast.error('Failed to calculate employee statistics');
    }
  };

  const calculateDailyRate = (formula) => {
    const salary = parseFloat(payrollData.salary) || 0;
    if (salary === 0) {
      toast.error('Please enter a salary amount first');
      return;
    }
    
    let dailyRate = 0;
    if (formula === '313') {
      dailyRate = (salary * 12) / 313;
    } else if (formula === '261') {
      dailyRate = (salary * 12) / 261;
    }
    
    setDailyRateFormula(formula);
    setCalculatedDailyRate(dailyRate);
    toast.success(`Daily rate calculated using ${formula} formula: ₱${dailyRate.toFixed(2)}`);
  };

  const fetchEmployees = async () => {
    try {
      const response = await axiosInstance.get('/employees');
      setEmployees(response.data);
    } catch (error) {
      console.error('Error fetching employees:', error);
      toast.error('Failed to fetch employees');
    }
  };

  const fetchAdmins = async () => {
    // Only super admins can fetch admin list
    if (!user.is_super_admin) {
      console.log('Admin list fetch skipped - user is not super admin');
      return;
    }
    
    try {
      const response = await axiosInstance.get('/admins');
      setAdmins(response.data);
      console.log(`Loaded ${response.data.length} admin accounts`);
    } catch (error) {
      console.error('Error fetching admins:', error);
      if (error.response?.status === 403) {
        console.error('Access denied: Only super admins can view admin list');
      } else {
        toast.error('Failed to fetch admin accounts');
      }
    }
  };

  const fetchAttendance = async () => {
    try {
      const response = await axiosInstance.get('/attendance');
      setAttendance(response.data);
    } catch (error) {
      console.error('Error fetching attendance:', error);
      toast.error('Failed to fetch attendance records');
    }
  };

  const fetchStats = async () => {
    try {
      const response = await axiosInstance.get('/dashboard/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
      toast.error('Failed to fetch dashboard statistics');
    }
  };

  const fetchBranchSchedules = async () => {
    try {
      const response = await axiosInstance.get('/schedules');
      setBranchSchedules(response.data);
    } catch (error) {
      console.error('Error fetching branch schedules:', error);
      toast.error('Failed to fetch branch schedules');
    }
  };

  const fetchPayrollEmployees = async () => {
    try {
      const response = await axiosInstance.get('/payroll/employees');
      setPayrollEmployees(response.data);
    } catch (error) {
      console.error('Error fetching payroll employees:', error);
      toast.error('Failed to fetch payroll employees');
    }
  };

  const fetchPayrollStats = async () => {
    try {
      const response = await axiosInstance.get('/payroll/dashboard/stats');
      setPayrollStats(response.data);
    } catch (error) {
      console.error('Error fetching payroll stats:', error);
      toast.error('Failed to fetch payroll statistics');
    }
  };

  const fetchPayrollAttendanceData = async () => {
    console.log('fetchPayrollAttendanceData called with filters:', payrollAttendanceFilters);
    
    if (!payrollAttendanceFilters.start_date || !payrollAttendanceFilters.end_date) {
      toast.error('Please select both start and end dates');
      return;
    }

    setIsLoadingPayrollAttendance(true);
    
    try {
      // Fetch attendance records from HRIS database
      const params = new URLSearchParams({
        start_date: payrollAttendanceFilters.start_date,
        end_date: payrollAttendanceFilters.end_date,
        ...(payrollAttendanceFilters.name && { name: payrollAttendanceFilters.name }),
        ...(payrollAttendanceFilters.branch !== 'all' && { branch: payrollAttendanceFilters.branch })
      });

      console.log('Fetching attendance with params:', params.toString());
      const response = await axiosInstance.get(`/attendance?${params}`);
      const attendanceRecords = response.data;
      console.log('Attendance records fetched:', attendanceRecords.length);
      
      // Get payroll employees to filter only relevant attendance
      const payrollResponse = await axiosInstance.get('/payroll/employees');
      const payrollEmployees = payrollResponse.data;
      console.log('Payroll employees fetched:', payrollEmployees.length);
      
      const payrollEmployeeIds = new Set(payrollEmployees.map(emp => emp.employee_id));
      console.log('Payroll employee IDs:', Array.from(payrollEmployeeIds));
      
      // Filter attendance records for payroll employees only
      const payrollAttendance = attendanceRecords.filter(record => 
        payrollEmployeeIds.has(record.user_id)
      );
      console.log('Filtered payroll attendance records:', payrollAttendance.length);

      setPayrollAttendanceData(payrollAttendance);
      
      // Calculate analytics
      calculatePayrollAttendanceAnalytics(payrollAttendance, payrollEmployees);
      
    } catch (error) {
      console.error('Error fetching payroll attendance data:', error);
      toast.error('Failed to fetch attendance data');
    } finally {
      setIsLoadingPayrollAttendance(false);
    }
  };

  const calculatePayrollAttendanceAnalytics = (attendanceRecords, payrollEmployees) => {
    const startDate = new Date(payrollAttendanceFilters.start_date);
    const endDate = new Date(payrollAttendanceFilters.end_date);
    
    // Calculate working days (excluding weekends)
    let workingDays = 0;
    let currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      if (dayOfWeek !== 0 && dayOfWeek !== 6) { // Not Sunday (0) or Saturday (6)
        workingDays++;
      }
      currentDate.setDate(currentDate.getDate() + 1);
    }

    // Group records by employee and date
    const employeeAttendance = {};
    
    console.log('Processing attendance records:', attendanceRecords.length);
    
    attendanceRecords.forEach(record => {
      // Extract date from timestamp field (backend returns timestamp, not date)
      const recordDate = record.timestamp ? record.timestamp.split('T')[0] : null; // Convert '2025-09-17T06:49:38.457000' to '2025-09-17'
      const employeeId = record.user_id;
      
      console.log(`Processing record: ${record.user_name} - ${recordDate} - ${record.type}`);
      
      if (!recordDate) {
        console.warn(`Skipping record with missing date: ${record.id}`);
        return;
      }
      
      if (!employeeAttendance[employeeId]) {
        employeeAttendance[employeeId] = {};
      }
      
      if (!employeeAttendance[employeeId][recordDate]) {
        employeeAttendance[employeeId][recordDate] = {
          present: false,
          late_minutes: 0,
          undertime_minutes: 0
        };
      }
      
      // Mark as present if there's a time_in record
      if (record.type === 'time_in') {
        employeeAttendance[employeeId][recordDate].present = true;
        console.log(`Marked ${record.user_name} present on ${recordDate}`);
        
        // Calculate late minutes
        if (record.late_minutes > 0) {
          employeeAttendance[employeeId][recordDate].late_minutes = record.late_minutes;
        }
      }
      
      // Calculate undertime minutes
      if (record.type === 'time_out' && record.undertime_minutes > 0) {
        employeeAttendance[employeeId][recordDate].undertime_minutes = record.undertime_minutes;
      }
    });

    // Calculate analytics - employee-specific when filtered, all employees when not filtered
    let totalDaysPresent = 0;
    let totalDaysAbsent = 0;
    let totalMinutesLate = 0;
    let totalMinutesUndertime = 0;
    let totalGrossPay = 0;
    let employeeDailyRate = 0;
    
    if (payrollAttendanceFilters.name.trim()) {
      // Employee-specific calculation when filter is applied
      const filteredEmployee = payrollEmployees.find(emp => 
        emp.full_name?.toLowerCase().includes(payrollAttendanceFilters.name.toLowerCase()) ||
        emp.employee_id?.toLowerCase().includes(payrollAttendanceFilters.name.toLowerCase())
      );
      
      if (filteredEmployee) {
        const basicSalary = parseFloat(filteredEmployee.salary) || 0;
        employeeDailyRate = (basicSalary * 12) / 313; // Using 313 formula
        
        // Calculate only for the filtered employee
        const employeeId = filteredEmployee.employee_id;
        const employeeDates = employeeAttendance[employeeId] || {};
        const presentDates = Object.keys(employeeDates).filter(date => employeeDates[date].present);
        
        totalDaysPresent = presentDates.length;
        totalDaysAbsent = Math.max(0, workingDays - totalDaysPresent); // Expected working days minus present days
        
        // Calculate late/undertime minutes for this employee only
        presentDates.forEach(date => {
          totalMinutesLate += employeeDates[date].late_minutes || 0;
          totalMinutesUndertime += employeeDates[date].undertime_minutes || 0;
        });
        
        // Calculate total gross pay = daily rate × days present (no allowances)
        totalGrossPay = employeeDailyRate * totalDaysPresent;
        
        console.log(`Employee-specific calculation for ${filteredEmployee.full_name}:`);
        console.log(`- Daily rate: ₱${employeeDailyRate.toFixed(2)}`);
        console.log(`- Present days: ${totalDaysPresent}`);
        console.log(`- Absent days: ${totalDaysAbsent}`);
        console.log(`- Working days in range: ${workingDays}`);
        console.log(`- Late minutes: ${totalMinutesLate}`);
        console.log(`- Undertime minutes: ${totalMinutesUndertime}`);
        console.log(`- Total gross pay: ₱${totalGrossPay.toFixed(2)}`);
      }
    } else {
      // All employees calculation when no filter is applied (original logic)
      const payrollEmployeeIds = payrollEmployees.map(emp => emp.employee_id);
      
      payrollEmployeeIds.forEach(employeeId => {
        const employeeDates = employeeAttendance[employeeId] || {};
        const presentDates = Object.keys(employeeDates).filter(date => employeeDates[date].present);
        
        presentDates.forEach(date => {
          totalDaysPresent++;
          totalMinutesLate += employeeDates[date].late_minutes || 0;
          totalMinutesUndertime += employeeDates[date].undertime_minutes || 0;
        });
      });
      
      const totalExpectedDays = payrollEmployeeIds.length * workingDays;
      totalDaysAbsent = totalExpectedDays - totalDaysPresent;
      
      console.log('All employees calculation:');
      console.log(`- Payroll employees: ${payrollEmployees.length}`);
      console.log(`- Working days in range: ${workingDays}`);
      console.log(`- Total expected days: ${totalExpectedDays}`);
      console.log(`- Days present: ${totalDaysPresent}`);
      console.log(`- Days absent: ${totalDaysAbsent}`);
    }

    setPayrollAttendanceAnalytics({
      total_employees: payrollEmployees.length,
      days_present: totalDaysPresent,
      days_absent: totalDaysAbsent,
      total_minutes_late: totalMinutesLate,
      total_minutes_undertime: totalMinutesUndertime,
      working_days: workingDays,
      total_gross_pay: totalGrossPay,
      daily_rate: employeeDailyRate
    });
  };

  const handleCreatePayrollEmployee = async () => {
    if (!selectedHRISEmployee) {
      toast.error('Please select an employee first');
      return;
    }

    if (!payrollData.salary) {
      toast.error('Please enter salary amount');
      return;
    }

    try {
      const createData = {
        employee_id: selectedHRISEmployee.id,
        salary: parseFloat(payrollData.salary),
        is_minimum_wage: payrollData.is_minimum_wage,
        tax_enabled: payrollData.tax_enabled,
        leave_credits: parseInt(payrollData.leave_credits) || 0,
        allowances: {
          mf: parseFloat(payrollData.allowances.mf) || 0,
          gas_allowance: parseFloat(payrollData.allowances.gas_allowance) || 0,
          load_allowance: parseFloat(payrollData.allowances.load_allowance) || 0,
          housing_allowance: parseFloat(payrollData.allowances.housing_allowance) || 0
        },
        deductions: payrollData.deductions
      };

      await axiosInstance.post('/payroll/employees', createData);
      
      toast.success('Employee registered for payroll successfully!');
      
      // Reset form
      setSelectedHRISEmployee(null);
      setSearchEmployeeQuery('');
      setDailyRateFormula(null);
      setCalculatedDailyRate(0);
      setPayrollData({
        employee_id: '',
        salary: '',
        is_minimum_wage: false,
        tax_enabled: true, // Reset to default (enabled)
        leave_credits: '',
        allowances: { mf: '', gas_allowance: '', load_allowance: '', housing_allowance: '' },
        deductions: { sss: false, phic: false, hdmf: false }
      });

      // Refresh payroll data
      fetchPayrollEmployees();
      fetchPayrollStats();
      
    } catch (error) {
      console.error('Error creating payroll employee:', error);
      if (error.response?.data?.detail) {
        toast.error(error.response.data.detail);
      } else {
        toast.error('Failed to register employee for payroll');
      }
    }
  };

  const handleEditPayrollEmployee = (employee) => {
    setEditingPayrollEmployee(employee);
    setPayrollData({
      employee_id: employee.employee_id,
      salary: employee.salary.toString(),
      is_minimum_wage: employee.is_minimum_wage,
      tax_enabled: employee.tax_enabled || true,
      leave_credits: employee.leave_credits.toString(),
      allowances: employee.allowances,
      deductions: employee.deductions
    });
    setIsEditPayrollDialogOpen(true);
  };

  const handleUpdatePayrollEmployee = async (e) => {
    e.preventDefault();
    
    if (!editingPayrollEmployee) {
      toast.error('No employee selected for editing');
      return;
    }

    try {
      const updateData = {
        salary: parseFloat(payrollData.salary),
        is_minimum_wage: payrollData.is_minimum_wage,
        tax_enabled: payrollData.tax_enabled,
        leave_credits: parseInt(payrollData.leave_credits) || 0,
        allowances: {
          mf: parseFloat(payrollData.allowances.mf) || 0,
          gas_allowance: parseFloat(payrollData.allowances.gas_allowance) || 0,
          load_allowance: parseFloat(payrollData.allowances.load_allowance) || 0,
          housing_allowance: parseFloat(payrollData.allowances.housing_allowance) || 0
        },
        deductions: payrollData.deductions
      };

      await axiosInstance.put(`/payroll/employees/${editingPayrollEmployee.id}`, updateData);
      
      toast.success('Payroll employee updated successfully!');
      setIsEditPayrollDialogOpen(false);
      setEditingPayrollEmployee(null);
      fetchPayrollEmployees();
      
      // Reset form
      setPayrollData({
        employee_id: '',
        salary: '',
        is_minimum_wage: false,
        tax_enabled: true,
        leave_credits: '',
        allowances: { mf: '', gas_allowance: '', load_allowance: '', housing_allowance: '' },
        deductions: { sss: false, phic: false, hdmf: false }
      });
    } catch (error) {
      console.error('Error updating payroll employee:', error);
      toast.error(error.response?.data?.detail || 'Failed to update payroll employee');
    }
  };

  const handleDeletePayrollEmployee = async (employee) => {
    if (!window.confirm(`Are you sure you want to delete ${employee.full_name} from payroll? This action cannot be undone.`)) {
      return;
    }

    try {
      await axiosInstance.delete(`/payroll/employees/${employee.id}`);
      toast.success(`${employee.full_name} has been removed from payroll successfully!`);
      fetchPayrollEmployees();
    } catch (error) {
      console.error('Error deleting payroll employee:', error);
      toast.error(error.response?.data?.detail || 'Failed to delete payroll employee');
    }
  };

  // Apply filters to attendance data
  const applyFilters = () => {
    let filtered = [...attendance];

    if (reportFilters.startDate || reportFilters.endDate) {
      filtered = filtered.filter(record => {
        let recordDateStr;
        if (record.timestamp.includes('+08:00')) {
          recordDateStr = record.timestamp.split('T')[0];
        } else {
          const utcTime = new Date(record.timestamp + 'Z');
          const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000));
          recordDateStr = taipeiTime.toISOString().split('T')[0];
        }
        
        const recordDate = recordDateStr;
        const startDateFilter = reportFilters.startDate || '1900-01-01';
        const endDateFilter = reportFilters.endDate || '2099-12-31';
        
        return recordDate >= startDateFilter && recordDate <= endDateFilter;
      });
    }

    if (reportFilters.employeeId !== 'all') {
      const searchName = reportFilters.employeeId.toLowerCase();
      filtered = filtered.filter(record => 
        record.user_name && record.user_name.toLowerCase().includes(searchName)
      );
    }

    if (reportFilters.attendanceType !== 'all') {
      filtered = filtered.filter(record => record.type === reportFilters.attendanceType);
    }

    if (reportFilters.branch !== 'all') {
      filtered = filtered.filter(record => {
        const employee = employees.find(emp => emp.id === record.user_id);
        return employee && employee.branch === reportFilters.branch;
      });
    }

    if (reportFilters.status && reportFilters.status !== 'all') {
      filtered = filtered.filter(record => record.status === reportFilters.status);
    }

    setFilteredAttendance(filtered);
  };

  useEffect(() => {
    applyFilters();
  }, [attendance, reportFilters, employees]);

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
    
    Object.keys(branches).forEach(branch => {
      branches[branch].sort((a, b) => a.full_name.localeCompare(b.full_name));
    });
    
    return branches;
  };

  // Get employee status (present/absent/completed)
  const getEmployeeStatus = (employeeId) => {
    const today = new Date().toDateString();
    const todayRecords = attendance.filter(record => {
      const recordDate = new Date(record.timestamp).toDateString();
      return record.user_id === employeeId && recordDate === today;
    });

    const timeInRecords = todayRecords.filter(r => r.type === 'time_in');
    const timeOutRecords = todayRecords.filter(r => r.type === 'time_out');

    if (timeInRecords.length === 0) return 'absent';
    if (timeOutRecords.length > 0) return 'completed';
    return 'present';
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

  // Get unique branches from employees data
  const getUniqueBranches = () => {
    const branches = employees
      .map(emp => emp.branch)
      .filter(branch => branch && branch.trim() !== '')
      .filter((branch, index, array) => array.indexOf(branch) === index)
      .sort();
    return branches;
  };

  // Get filtered HRIS employees for new employee modal
  const filteredHRISEmployees = employees.filter(emp => {
    if (!searchEmployeeQuery.trim()) return false;
    const query = searchEmployeeQuery.toLowerCase();
    return (
      emp.full_name?.toLowerCase().includes(query) ||
      emp.employee_id?.toLowerCase().includes(query) ||
      emp.email?.toLowerCase().includes(query)
    );
  });

  // Helper function to format timestamp from backend
  const formatTimestampFromBackend = (timestamp) => {
    let timeStr;
    
    if (timestamp.includes('+08:00')) {
      timeStr = timestamp.split('T')[1].split('+')[0];
    } else {
      const utcTime = new Date(timestamp + 'Z');
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000));
      timeStr = taipeiTime.toISOString().split('T')[1].split('.')[0];
    }
    
    const [hours, minutes, seconds] = timeStr.split(':');
    const hour24 = parseInt(hours);
    const hour12 = hour24 === 0 ? 12 : hour24 > 12 ? hour24 - 12 : hour24;
    const ampm = hour24 >= 12 ? 'PM' : 'AM';
    return `${hour12.toString().padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
  };

  // Helper function to format date from backend timestamp
  const formatDateFromBackend = (timestamp) => {
    let dateStr;
    
    if (timestamp.includes('+08:00')) {
      dateStr = timestamp.split('T')[0];
    } else {
      const utcTime = new Date(timestamp + 'Z');
      const taipeiTime = new Date(utcTime.getTime() + (8 * 60 * 60 * 1000));
      dateStr = taipeiTime.toISOString().split('T')[0];
    }
    
    const [year, month, day] = dateStr.split('-');
    const date = new Date(year, month - 1, day);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short', 
      day: 'numeric' 
    });
  };

  // Get today's attendance for dashboard
  const getTodayAttendance = () => {
    const today = new Date().toDateString();
    return attendance.filter(record => 
      new Date(record.timestamp).toDateString() === today
    );
  };

  // CRUD Operations for Employees
  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/employees', newEmployee);
      toast.success('Employee created successfully!');
      setIsCreateDialogOpen(false);
      setNewEmployee({
        email: '',
        password: '',
        full_name: '',
        employee_id: '',
        branch: '',
        position: '',
        department: ''
      });
      fetchEmployees();
    } catch (error) {
      console.error('Error creating employee:', error);
      toast.error(error.response?.data?.detail || 'Failed to create employee');
    }
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    
    // Validate password if provided
    if (newPassword && newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    
    if (newPassword && newPassword.length < 6) {
      toast.error('Password must be at least 6 characters long');
      return;
    }
    
    try {
      const updateData = { ...selectedEmployee };
      
      // Only include password if it's being changed
      if (newPassword) {
        updateData.password = newPassword;
      }
      
      await axiosInstance.put(`/employees/${selectedEmployee.id}`, updateData);
      toast.success(newPassword ? 'Employee and password updated successfully!' : 'Employee updated successfully!');
      setIsEditDialogOpen(false);
      setSelectedEmployee(null);
      setNewPassword('');
      setConfirmPassword('');
      fetchEmployees();
    } catch (error) {
      console.error('Error updating employee:', error);
      toast.error(error.response?.data?.detail || 'Failed to update employee');
    }
  };

  const handleDeleteEmployee = async (employeeId) => {
    const employeeName = employees.find(emp => emp.id === employeeId)?.full_name || 'employee';
    
    if (window.confirm(`Are you sure you want to delete ${employeeName}?\n\nThis action cannot be undone and will permanently remove all associated data.`)) {
      try {
        await axiosInstance.delete(`/employees/${employeeId}`);
        toast.success('Employee deleted successfully!');
        fetchEmployees();
      } catch (error) {
        console.error('Error deleting employee:', error);
        toast.error(error.response?.data?.detail || 'Failed to delete employee');
      }
    }
  };

  // CRUD Operations for Admins
  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/admins', newAdmin);
      toast.success('Admin created successfully!');
      setIsCreateAdminDialogOpen(false);
      setNewAdmin({ email: '', password: '', full_name: '' });
      fetchAdmins();
    } catch (error) {
      console.error('Error creating admin:', error);
      toast.error(error.response?.data?.detail || 'Failed to create admin');
    }
  };

  const handleUpdateAdmin = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/admins/${selectedAdmin.id}`, selectedAdmin);
      toast.success('Admin updated successfully!');
      setIsEditAdminDialogOpen(false);
      setSelectedAdmin(null);
      fetchAdmins();
    } catch (error) {
      console.error('Error updating admin:', error);
      toast.error(error.response?.data?.detail || 'Failed to update admin');
    }
  };

  const handleDeleteAdmin = async (adminId) => {
    const adminName = admins.find(admin => admin.id === adminId)?.full_name || 'admin';
    const confirmMessage = `Are you sure you want to delete ${adminName}?\n\nThis action cannot be undone and will remove all administrative access for this user.`;
    
    if (window.confirm(confirmMessage)) {
      try {
        await axiosInstance.delete(`/admins/${adminId}`);
        toast.success('Admin deleted successfully!');
        fetchAdmins();
      } catch (error) {
        console.error('Error deleting admin:', error);
        toast.error(error.response?.data?.detail || 'Failed to delete admin');
      }
    }
  };

  // Attendance Operations
  const handleUpdateAttendance = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/attendance/${selectedAttendance.id}`, {
        type: selectedAttendance.type,
        comment: selectedAttendance.comment,
        location: selectedAttendance.location
      });
      toast.success('Attendance record updated successfully!');
      setIsEditAttendanceDialogOpen(false);
      setSelectedAttendance(null);
      fetchAttendance();
    } catch (error) {
      console.error('Error updating attendance:', error);
      toast.error(error.response?.data?.detail || 'Failed to update attendance record');
    }
  };

  const handleDeleteAttendance = async (attendanceId, employeeName) => {
    const confirmMessage = `Are you sure you want to delete this attendance record for ${employeeName}?\n\nThis action cannot be undone.`;
    
    if (window.confirm(confirmMessage)) {
      try {
        await axiosInstance.delete(`/attendance/${attendanceId}`);
        toast.success('Attendance record deleted successfully!');
        fetchAttendance();
        fetchStats();
      } catch (error) {
        console.error('Error deleting attendance:', error);
        toast.error(error.response?.data?.detail || 'Failed to delete attendance record');
      }
    }
  };

  // Branch Schedule Operations
  const handleCreateBranchSchedule = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.post('/schedules', newBranchSchedule);
      toast.success('Branch schedule created successfully!');
      setIsCreateBranchScheduleDialogOpen(false);
      setNewBranchSchedule({
        branch_name: '',
        start_time: '09:00',
        end_time: '17:00'
      });
      fetchBranchSchedules();
    } catch (error) {
      console.error('Error creating branch schedule:', error);
      toast.error(error.response?.data?.detail || 'Failed to create branch schedule');
    }
  };

  const handleUpdateBranchSchedule = async (e) => {
    e.preventDefault();
    try {
      await axiosInstance.put(`/schedules/${selectedBranchSchedule.id}`, {
        start_time: selectedBranchSchedule.start_time,
        end_time: selectedBranchSchedule.end_time
      });
      toast.success('Branch schedule updated successfully!');
      setIsEditBranchScheduleDialogOpen(false);
      setSelectedBranchSchedule(null);
      fetchBranchSchedules();
    } catch (error) {
      console.error('Error updating branch schedule:', error);
      toast.error(error.response?.data?.detail || 'Failed to update branch schedule');
    }
  };

  const handleDeleteBranchSchedule = async (scheduleId, branchName) => {
    const confirmMessage = `Are you sure you want to delete the schedule for ${branchName}?\n\nThis will affect all employees in this branch.`;
    
    if (window.confirm(confirmMessage)) {
      try {
        await axiosInstance.delete(`/schedules/${scheduleId}`);
        toast.success('Branch schedule deleted successfully!');
        fetchBranchSchedules();
      } catch (error) {
        console.error('Error deleting branch schedule:', error);
        toast.error(error.response?.data?.detail || 'Failed to delete branch schedule');
      }
    }
  };

  // Content renderer based on active menu item
  const renderContent = () => {
    switch (activeMenuItem) {
      case 'dashboard':
        return renderDashboard();
      case 'attendance':
        return renderAttendanceByBranch();
      case 'reports':
        return renderReports();
      case 'schedules':
        return renderSchedules();
      case 'employees':
        return renderEmployees();
      case 'settings':
        return renderSettings();
      // Payroll menu items
      case 'payroll-dashboard':
        return renderPayrollDashboard();
      case 'employee-management':
        return renderEmployeeManagement();
      case 'payroll-attendance':
        return renderPayrollAttendance();
      case 'payroll-database':
        return renderPayrollDatabase();
      case 'employee-running-status':
        return renderEmployeeRunningStatus();
      default:
        return renderDashboard();
    }
  };

  // Dashboard Content
  const renderDashboard = () => (
    <div className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-6">
        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.total_employees || 0}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Present Today</CardTitle>
            <UserCheck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.present_today || 0}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Absent Today</CardTitle>
            <Users className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.absent_today || 0}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Attendance Rate</CardTitle>
            <BarChart3 className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">
              {stats.total_employees > 0 ? Math.round((stats.present_today / stats.total_employees) * 100) : 0}%
            </div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Late Today</CardTitle>
            <Users className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.late_today || 0}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Undertime Today</CardTitle>
            <Users className="h-4 w-4 text-yellow-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{stats.undertime_today || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Today's Activity */}
      <Card className="glass shadow-lg border-0">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-gray-900">Today's Activity</CardTitle>
          <CardDescription>Recent attendance records from today</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {getTodayAttendance().slice(0, 10).map((record, index) => (
              <div key={record.id} className="flex items-center justify-between p-3 bg-white bg-opacity-50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <div className={`w-2 h-2 rounded-full ${record.type === 'time_in' ? 'bg-green-500' : 'bg-red-500'}`}></div>
                  <div>
                    <p className="font-medium text-gray-900">{record.user_name}</p>
                    <p className="text-sm text-gray-500">{record.type.replace('_', ' ').toUpperCase()}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-gray-900">{formatTimestampFromBackend(record.timestamp)}</p>
                  <div className="flex space-x-1 mt-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSelectedAttendance(record);
                        setIsEditAttendanceDialogOpen(true);
                      }}
                      className="h-6 w-6 p-0"
                    >
                      <Edit className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteAttendance(record.id, record.user_name)}
                      className="h-6 w-6 p-0 text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );

  // Attendance by Status Content
  const renderAttendanceByBranch = () => {
    // Categorize employees by status
    const onDutyEmployees = [];
    const absentEmployees = [];

    employees.forEach(employee => {
      const status = getEmployeeStatus(employee.id);
      if (status === 'present') {
        onDutyEmployees.push(employee);
      } else if (status === 'absent') {
        absentEmployees.push(employee);
      }
      // Note: 'completed' employees are not shown in either category as they've finished their workday
    });

    // Sort employees by name
    onDutyEmployees.sort((a, b) => a.full_name.localeCompare(b.full_name));
    absentEmployees.sort((a, b) => a.full_name.localeCompare(b.full_name));
    
    // Combine all employees for table display
    const allEmployees = [
      ...onDutyEmployees.map(emp => ({ ...emp, status: 'On Duty' })),
      ...absentEmployees.map(emp => ({ ...emp, status: 'Absent' }))
    ];
    
    return (
      <div className="h-full flex flex-col">
        {/* Fixed Summary Cards */}
        <div className="flex-shrink-0 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-green-600" />
                  On Duty
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-green-600">{onDutyEmployees.length}</div>
                <p className="text-sm text-gray-600">employees currently working</p>
              </CardContent>
            </Card>

            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-gray-600" />
                  Absent
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-gray-600">{absentEmployees.length}</div>
                <p className="text-sm text-gray-600">employees not present today</p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Fixed Header + Scrollable Table */}
        <div className="flex-1 min-h-0">
          <Card className="glass shadow-lg border-0 h-full flex flex-col">
            <CardHeader className="flex-shrink-0 pb-0">
              <CardTitle>Employee Attendance Status</CardTitle>
              <CardDescription>
                Showing {allEmployees.length} employees with their current status
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 p-0 flex flex-col">
              {/* Fixed Table Header */}
              <div className="flex-shrink-0 border-b bg-gray-50">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Employee Name</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Branch</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Status</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Position</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Department</th>
                    </tr>
                  </thead>
                </table>
              </div>
              
              {/* Scrollable Table Body */}
              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse">
                  <tbody>
                    {allEmployees.map((employee) => (
                      <tr key={employee.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="p-4">
                          <div className="font-medium text-gray-900">{employee.full_name}</div>
                          <div className="text-sm text-gray-500">ID: {employee.employee_id || 'N/A'}</div>
                        </td>
                        <td className="p-4">{employee.branch || 'No Branch'}</td>
                        <td className="p-4">
                          <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                            employee.status === 'On Duty' 
                              ? 'bg-green-100 text-green-800' 
                              : 'bg-gray-100 text-gray-800'
                          }`}>
                            {employee.status}
                          </span>
                        </td>
                        <td className="p-4">{employee.position || 'No Position'}</td>
                        <td className="p-4">{employee.department || 'No Department'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                {/* Empty State */}
                {allEmployees.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <Users className="h-16 w-16 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No employees found</h3>
                    <p className="text-gray-500 text-center">
                      No employee data available to display.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [reportFilters.startDate, reportFilters.endDate, reportFilters.employeeId, reportFilters.branch, reportFilters.status]);

  // Reports Content (existing reports tab)
  const renderReports = () => {
    // Calculate pagination
    const totalRecords = filteredAttendance.length;
    const totalPages = Math.ceil(totalRecords / itemsPerPage);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const currentRecords = filteredAttendance.slice(startIndex, endIndex);
    
    return (
      <div className="h-full flex flex-col">
        {/* Fixed Filter Section */}
        <div className="flex-shrink-0 mb-6">
          <Card className="glass shadow-lg border-0">
            <CardHeader>
              <CardTitle>Filter Reports</CardTitle>
              <CardDescription>Filter attendance records by date, employee, and type</CardDescription>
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
                  <Label>Employee Name</Label>
                  <Input
                    type="text"
                    placeholder="Enter employee name (leave empty for all employees)"
                    value={reportFilters.employeeId === 'all' ? '' : reportFilters.employeeId}
                    onChange={(e) => setReportFilters({
                      ...reportFilters, 
                      employeeId: e.target.value.trim() === '' ? 'all' : e.target.value
                    })}
                    className="w-full"
                  />
                </div>

                <div>
                  <Label>Status Filter</Label>
                  <Select
                    value={reportFilters.status || 'all'}
                    onValueChange={(value) => setReportFilters({...reportFilters, status: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Status</SelectItem>
                      <SelectItem value="on_time">On Time</SelectItem>
                      <SelectItem value="late">Late</SelectItem>
                      <SelectItem value="undertime">Undertime</SelectItem>
                      <SelectItem value="no_schedule">No Schedule</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <Button
                  onClick={() => {
                    setReportFilters({
                      startDate: '',
                      endDate: '',
                      employeeId: 'all',
                      attendanceType: 'all',
                      branch: 'all',
                      status: 'all'
                    });
                    setCurrentPage(1);
                  }}
                  variant="outline"
                >
                  Clear Filters
                </Button>
                <Button 
                  onClick={printReport}
                  variant="outline"
                  disabled={filteredAttendance.length === 0}
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
                <Button 
                  onClick={exportToPDF}
                  variant="outline"
                  disabled={filteredAttendance.length === 0 || isExporting}
                >
                  <Download className="h-4 w-4 mr-2" />
                  {isExporting ? 'Exporting...' : 'Download PDF'}
                </Button>
                <Button 
                  onClick={exportToCSV}
                  variant="outline"
                  disabled={filteredAttendance.length === 0}
                >
                  <FileDown className="h-4 w-4 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Fixed Header + Scrollable Table */}
        <div className="flex-1 min-h-0">
          <Card className="glass shadow-lg border-0 h-full flex flex-col">
            <CardHeader className="flex-shrink-0 pb-0">
              <div className="flex justify-between items-start">
                <div>
                  <CardTitle>Attendance Records</CardTitle>
                  <CardDescription>
                    Showing {startIndex + 1}-{Math.min(endIndex, totalRecords)} of {totalRecords} records
                    {totalPages > 1 && ` (Page ${currentPage} of ${totalPages})`}
                  </CardDescription>
                </div>
                
                {/* Entries per page selector */}
                <div className="flex items-center gap-2">
                  <Label className="text-sm text-gray-600">Show:</Label>
                  <Select
                    value={itemsPerPage.toString()}
                    onValueChange={(value) => {
                      setItemsPerPage(parseInt(value));
                      setCurrentPage(1);
                    }}
                  >
                    <SelectTrigger className="w-20">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="20">20</SelectItem>
                      <SelectItem value="30">30</SelectItem>
                      <SelectItem value="40">40</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                    </SelectContent>
                  </Select>
                  <Label className="text-sm text-gray-600">entries</Label>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 min-h-0 p-0 flex flex-col">
              {/* Fixed Table Header */}
              <div className="flex-shrink-0 border-b bg-gray-50">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Date</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Time</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Employee</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Branch</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Type</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Status</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Location</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Comments</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Photo</th>
                      <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Actions</th>
                    </tr>
                  </thead>
                </table>
              </div>
              
              {/* Scrollable Table Body */}
              <div className="flex-1 overflow-auto">
                <table className="w-full border-collapse">
                  <tbody>
                    {currentRecords.map((record) => (
                      <tr key={record.id} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="p-4">{formatDateFromBackend(record.timestamp)}</td>
                        <td className="p-4">{formatTimestampFromBackend(record.timestamp)}</td>
                        <td className="p-4">{record.user_name}</td>
                        <td className="p-4">{record.user_branch || 'N/A'}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded text-xs font-medium ${
                            record.type === 'time_in' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {record.type.replace('_', ' ').toUpperCase()}
                          </span>
                        </td>
                        <td className="p-4">
                          {record.status && (
                            <span className={`px-2 py-1 rounded text-xs font-medium ${
                              record.status === 'on_time' ? 'bg-green-100 text-green-800' :
                              record.status === 'late' ? 'bg-orange-100 text-orange-800' :
                              record.status === 'undertime' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {record.status === 'on_time' ? 'ON TIME' :
                               record.status === 'late' ? 'LATE' :
                               record.status === 'undertime' ? 'UNDERTIME' :
                               record.status?.toUpperCase() || 'N/A'}
                            </span>
                          )}
                        </td>
                        <td className="p-4 max-w-xs">
                          {record.location ? (
                            <div className="text-xs">
                              <div className="font-medium">{record.location.address || 'Unknown Address'}</div>
                              {record.location.latitude && record.location.longitude && (
                                <div className="text-gray-500">
                                  {record.location.latitude.toFixed(4)}, {record.location.longitude.toFixed(4)}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">No Location</span>
                          )}
                        </td>
                        <td className="p-4 max-w-xs">
                          {record.comment ? (
                            <div>
                              <div className="text-xs text-gray-700 truncate">
                                {record.comment.length > 50 ? `${record.comment.substring(0, 50)}...` : record.comment}
                              </div>
                              {record.comment.length > 50 && (
                                <button
                                  onClick={() => {
                                    setSelectedCommentRecord(record);
                                    setIsCommentModalOpen(true);
                                  }}
                                  className="text-xs text-blue-600 hover:text-blue-800 underline mt-1"
                                >
                                  View Full Comment
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">No Comments</span>
                          )}
                        </td>
                        <td className="p-4">
                          {record.photo_url ? (
                            <div className="flex items-center space-x-2">
                              <img 
                                src={record.photo_url} 
                                alt="Attendance" 
                                className="w-8 h-8 rounded-full object-cover cursor-pointer hover:opacity-80 transition-opacity"
                                onClick={() => {
                                  setSelectedPhotoRecord(record);
                                  setIsPhotoModalOpen(true);
                                }}
                              />
                              <span className="text-xs text-green-600">✓</span>
                            </div>
                          ) : (
                            <span className="text-xs text-gray-400">No Photo</span>
                          )}
                        </td>
                        <td className="p-4">
                          <div className="flex space-x-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setSelectedAttendance(record);
                                setIsEditAttendanceDialogOpen(true);
                              }}
                            >
                              <Edit className="h-3 w-3" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteAttendance(record.id, record.user_name)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                
                {/* Empty State */}
                {currentRecords.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-12">
                    <CalendarCheck className="h-16 w-16 text-gray-400 mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No attendance records found</h3>
                    <p className="text-gray-500 text-center">
                      Try adjusting your filters or check back later for new records.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
            
            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex-shrink-0 border-t bg-gray-50 px-6 py-3">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-700">
                    Showing {startIndex + 1} to {Math.min(endIndex, totalRecords)} of {totalRecords} results
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    {/* Previous Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    
                    {/* Page Numbers */}
                    <div className="flex items-center space-x-2">
                      {/* First page */}
                      {currentPage > 3 && (
                        <>
                          <Button
                            variant={1 === currentPage ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(1)}
                          >
                            1
                          </Button>
                          {currentPage > 4 && <span className="text-gray-500">...</span>}
                        </>
                      )}
                      
                      {/* Surrounding pages */}
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(page => 
                          page >= Math.max(1, currentPage - 2) && 
                          page <= Math.min(totalPages, currentPage + 2)
                        )
                        .map(page => (
                          <Button
                            key={page}
                            variant={page === currentPage ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </Button>
                        ))
                      }
                      
                      {/* Last page */}
                      {currentPage < totalPages - 2 && (
                        <>
                          {currentPage < totalPages - 3 && <span className="text-gray-500">...</span>}
                          <Button
                            variant={totalPages === currentPage ? "default" : "outline"}
                            size="sm"
                            onClick={() => setCurrentPage(totalPages)}
                          >
                            {totalPages}
                          </Button>
                        </>
                      )}
                    </div>
                    
                    {/* Next Button */}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    );
  };

  // Schedules Content - Branch-Based Scheduling
  const renderSchedules = () => {
    // Get unique branches from employees
    const uniqueBranches = getUniqueBranches();
    
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Branch Schedules</h2>
            <p className="text-gray-600">Manage work schedules by branch - applies to all employees in each branch</p>
          </div>
          <Dialog open={isCreateBranchScheduleDialogOpen} onOpenChange={setIsCreateBranchScheduleDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-600 hover:bg-indigo-700">
                <Plus className="h-4 w-4 mr-2" />
                Add Branch Schedule
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Branch Schedule</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateBranchSchedule} className="space-y-4">
                <div>
                  <Label>Branch</Label>
                  <Select
                    value={newBranchSchedule.branch_name}
                    onValueChange={(value) => setNewBranchSchedule({...newBranchSchedule, branch_name: value})}
                    required
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select branch" />
                    </SelectTrigger>
                    <SelectContent>
                      {uniqueBranches.map(branch => (
                        <SelectItem key={branch} value={branch}>
                          {branch}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={newBranchSchedule.start_time}
                      onChange={(e) => setNewBranchSchedule({...newBranchSchedule, start_time: e.target.value})}
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={newBranchSchedule.end_time}
                      onChange={(e) => setNewBranchSchedule({...newBranchSchedule, end_time: e.target.value})}
                      required
                    />
                  </div>
                </div>
                
                <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-lg">
                  <p><strong>Schedule Rules:</strong></p>
                  <ul className="list-disc list-inside mt-1">
                    <li>Employees must clock in before start time</li>
                    <li>Late: Clock in 1+ minutes after start time</li>
                    <li>Undertime: Clock out 1+ minutes before end time</li>
                    <li>Clock out allowed 1 minute after end time</li>
                  </ul>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateBranchScheduleDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    Create Schedule
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {uniqueBranches.map(branch => {
            const branchSchedule = branchSchedules.find(schedule => schedule.branch_name === branch);
            const employeesInBranch = employees.filter(emp => emp.branch === branch);
            
            return (
              <Card key={branch} className="glass shadow-lg border-0">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-5 w-5 text-indigo-600" />
                      <span>{branch}</span>
                    </div>
                    <span className="text-sm font-normal text-gray-500">
                      {employeesInBranch.length} employees
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {branchSchedule ? (
                    <div className="space-y-4">
                      <div className="text-center p-4 bg-indigo-50 rounded-lg">
                        <div className="text-2xl font-bold text-indigo-600">
                          {branchSchedule.start_time} - {branchSchedule.end_time}
                        </div>
                        <div className="text-sm text-gray-600 mt-1">Working Hours</div>
                      </div>
                      
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedBranchSchedule(branchSchedule);
                            setIsEditBranchScheduleDialogOpen(true);
                          }}
                          className="flex-1"
                        >
                          <Edit className="h-3 w-3 mr-1" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteBranchSchedule(branchSchedule.id, branch)}
                          className="flex-1 text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="h-3 w-3 mr-1" />
                          Delete
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-8">
                      <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-500 text-sm">No schedule set</p>
                      <Button
                        size="sm"
                        onClick={() => {
                          setNewBranchSchedule({...newBranchSchedule, branch_name: branch});
                          setIsCreateBranchScheduleDialogOpen(true);
                        }}
                        className="mt-2 bg-indigo-600 hover:bg-indigo-700"
                      >
                        Set Schedule
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Edit Branch Schedule Dialog */}
        <Dialog open={isEditBranchScheduleDialogOpen} onOpenChange={setIsEditBranchScheduleDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Schedule for {selectedBranchSchedule?.branch_name}</DialogTitle>
            </DialogHeader>
            {selectedBranchSchedule && (
              <form onSubmit={handleUpdateBranchSchedule} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Start Time</Label>
                    <Input
                      type="time"
                      value={selectedBranchSchedule.start_time}
                      onChange={(e) => setSelectedBranchSchedule({
                        ...selectedBranchSchedule, 
                        start_time: e.target.value
                      })}
                      required
                    />
                  </div>
                  
                  <div>
                    <Label>End Time</Label>
                    <Input
                      type="time"
                      value={selectedBranchSchedule.end_time}
                      onChange={(e) => setSelectedBranchSchedule({
                        ...selectedBranchSchedule, 
                        end_time: e.target.value
                      })}
                      required
                    />
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditBranchScheduleDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    Update Schedule
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  // Settings Content
  const renderSettings = () => {
    // Function to update admin permissions
    const handlePermissionChange = async (adminId, permission, value) => {
      const admin = admins.find(a => a.id === adminId);
      if (!admin) return;

      const updatedPermissions = {
        ...admin.permissions,
        [permission]: value
      };

      try {
        await axiosInstance.put(`/admins/${adminId}/permissions`, updatedPermissions);
        
        // Update local state
        setAdmins(prevAdmins => 
          prevAdmins.map(a => 
            a.id === adminId 
              ? { ...a, permissions: updatedPermissions }
              : a
          )
        );
        
        toast.success('Permissions updated successfully');
      } catch (error) {
        console.error('Error updating permissions:', error);
        toast.error('Failed to update permissions');
      }
    };

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Admin Account Management</h2>
            <p className="text-gray-600">Manage administrator accounts and tab access permissions</p>
          </div>
          <Dialog open={isCreateAdminDialogOpen} onOpenChange={setIsCreateAdminDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-600 hover:bg-indigo-700">
                <Plus className="h-4 w-4 mr-2" />
                Add Admin
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Administrator</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateAdmin} className="space-y-4">
                <div>
                  <Label>Full Name</Label>
                  <Input
                    value={newAdmin.full_name}
                    onChange={(e) => setNewAdmin({...newAdmin, full_name: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={newAdmin.email}
                    onChange={(e) => setNewAdmin({...newAdmin, email: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={newAdmin.password}
                    onChange={(e) => setNewAdmin({...newAdmin, password: e.target.value})}
                    required
                  />
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateAdminDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    Add Admin
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="glass shadow-lg border-0">
          <CardHeader>
            <CardTitle>Administrator Accounts & Permissions</CardTitle>
            <CardDescription>
              Control which main tabs each administrator can access. Super Admin has full access to all tabs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left p-4 font-medium text-gray-900">Admin</th>
                    <th className="text-left p-4 font-medium text-gray-900">Email</th>
                    <th className="text-center p-4 font-medium text-gray-900">HRIS Access</th>
                    <th className="text-center p-4 font-medium text-gray-900">Payroll Access</th>
                    <th className="text-left p-4 font-medium text-gray-900">Status</th>
                    <th className="text-left p-4 font-medium text-gray-900">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.length > 0 ? (
                    admins.map((admin, index) => (
                      <tr key={admin.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div>
                              <div className="font-medium text-gray-900">{admin.full_name}</div>
                              {admin.is_super_admin && (
                                <div className="text-xs text-purple-600 font-medium">Super Administrator</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                          {admin.email}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          {admin.is_super_admin ? (
                            <span className="text-green-600 font-medium">Always Enabled</span>
                          ) : (
                            <label className="inline-flex items-center">
                              <input
                                type="checkbox"
                                checked={admin.permissions?.hris_access || false}
                                onChange={(e) => handlePermissionChange(admin.id, 'hris_access', e.target.checked)}
                                className="form-checkbox h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500 focus:ring-2"
                              />
                              <span className="ml-2 text-sm text-gray-700">
                                {admin.permissions?.hris_access ? 'Enabled' : 'Disabled'}
                              </span>
                            </label>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          {admin.is_super_admin ? (
                            <span className="text-green-600 font-medium">Always Enabled</span>
                          ) : (
                            <label className="inline-flex items-center">
                              <input
                                type="checkbox"
                                checked={admin.permissions?.payroll_access || false}
                                onChange={(e) => handlePermissionChange(admin.id, 'payroll_access', e.target.checked)}
                                className="form-checkbox h-5 w-5 text-indigo-600 rounded focus:ring-indigo-500 focus:ring-2"
                              />
                              <span className="ml-2 text-sm text-gray-700">
                                {admin.permissions?.payroll_access ? 'Enabled' : 'Disabled'}
                              </span>
                            </label>
                          )}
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
                              setSelectedAdmin(admin);
                              setIsEditAdminDialogOpen(true);
                            }}
                          >
                            <Edit className="h-3 w-3" />
                          </Button>
                          {!admin.is_super_admin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteAdmin(admin.id)}
                              className="text-red-600 hover:text-red-800"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center">
                        <div className="flex flex-col items-center">
                          <Users className="h-12 w-12 text-gray-400 mb-4" />
                          <h3 className="text-lg font-medium text-gray-900 mb-2">No administrators yet</h3>
                          <p className="text-gray-500">Get started by adding your first administrator.</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {/* Edit Admin Dialog */}
        <Dialog open={isEditAdminDialogOpen} onOpenChange={setIsEditAdminDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Administrator</DialogTitle>
            </DialogHeader>
            {selectedAdmin && (
              <form onSubmit={handleUpdateAdmin} className="space-y-4">
                <div>
                  <Label>Full Name</Label>
                  <Input
                    value={selectedAdmin.full_name}
                    onChange={(e) => setSelectedAdmin({...selectedAdmin, full_name: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={selectedAdmin.email}
                    onChange={(e) => setSelectedAdmin({...selectedAdmin, email: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <Label>Password (leave empty to keep current)</Label>
                  <Input
                    type="password"
                    value={selectedAdmin.password || ''}
                    onChange={(e) => setSelectedAdmin({...selectedAdmin, password: e.target.value})}
                  />
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsEditAdminDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    Save Changes
                  </Button>
                </div>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  };

  // Payroll Content Renderers
  const renderPayrollDashboard = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Payroll Dashboard</h2>
        <p className="text-gray-600">Overview of payroll system and employee management</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Payroll Employees</CardTitle>
            <Users className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{payrollStats.total_payroll_employees}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active Employees</CardTitle>
            <UserCheck className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{payrollStats.active_employees}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Minimum Wage Employees</CardTitle>
            <FileText className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{payrollStats.minimum_wage_employees}</div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Above Minimum Wage</CardTitle>
            <FileText className="h-4 w-4 text-purple-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{payrollStats.above_minimum_wage_employees}</div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
        <Card className="glass shadow-lg border-0">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900">Monthly Payroll Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Total Monthly Payroll:</span>
              <span className="text-lg font-bold text-green-600">₱{payrollStats.total_monthly_payroll?.toLocaleString()}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Average Salary:</span>
              <span className="text-lg font-bold text-blue-600">₱{payrollStats.average_salary?.toLocaleString()}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="glass shadow-lg border-0">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-gray-900">Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button 
              onClick={() => setActiveMenuItem('new-employee')}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Register New Employee
            </Button>
            <Button 
              onClick={() => setActiveMenuItem('employee-management')}
              variant="outline"
              className="w-full"
            >
              <Users className="h-4 w-4 mr-2" />
              Manage Employees
            </Button>
            <Button 
              onClick={() => setActiveMenuItem('payslip')}
              variant="outline"  
              className="w-full"
            >
              <FileText className="h-4 w-4 mr-2" />
              Generate Payslips
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );

  const renderNewEmployee = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">New Employee Registration</h2>
        <p className="text-gray-600">Search and register employees from HRIS database for payroll</p>
      </div>

      {/* Employee Search */}
      <Card className="glass shadow-lg border-0">
        <CardHeader>
          <CardTitle>Search Employee</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Employee Name or ID</Label>
            <Input
              placeholder="Enter employee name, ID, or email..."
              value={searchEmployeeQuery}
              onChange={(e) => setSearchEmployeeQuery(e.target.value)}
            />
          </div>
          
          {searchEmployeeQuery && (
            <div className="space-y-2">
              <Label>Search Results</Label>
              <div className="max-h-40 overflow-y-auto border rounded-lg">
                {employees
                  .filter(emp => 
                    (emp.full_name?.toLowerCase().includes(searchEmployeeQuery.toLowerCase())) ||
                    (emp.employee_id?.toLowerCase().includes(searchEmployeeQuery.toLowerCase())) ||
                    (emp.email?.toLowerCase().includes(searchEmployeeQuery.toLowerCase()))
                  )
                  .map(employee => (
                    <div
                      key={employee.id}
                      onClick={() => setSelectedHRISEmployee(employee)}
                      className={`p-3 cursor-pointer hover:bg-gray-50 border-b ${
                        selectedHRISEmployee?.id === employee.id ? 'bg-indigo-50' : ''
                      }`}
                    >
                      <div className="font-medium">{employee.full_name}</div>
                      <div className="text-sm text-gray-500">
                        ID: {employee.employee_id} | {employee.email} | {employee.branch}
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payroll Registration Form */}
      {selectedHRISEmployee && (
        <Card className="glass shadow-lg border-0">
          <CardHeader>
            <CardTitle>Register Employee for Payroll</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Employee Info Display */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <h4 className="font-medium mb-2">Selected Employee</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><strong>Name:</strong> {selectedHRISEmployee.full_name}</div>
                <div><strong>ID:</strong> {selectedHRISEmployee.employee_id}</div>
                <div><strong>Email:</strong> {selectedHRISEmployee.email}</div>
                <div><strong>Branch:</strong> {selectedHRISEmployee.branch}</div>
              </div>
            </div>

            {/* Salary Package */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label>Salary Package</Label>
                  <Input
                    type="number"
                    placeholder="Enter salary amount"
                    value={payrollData.salary}
                    onChange={(e) => {
                      setPayrollData({...payrollData, salary: e.target.value});
                      // Reset daily rate calculation when salary changes
                      setDailyRateFormula(null);
                      setCalculatedDailyRate(0);
                    }}
                  />
                </div>
              </div>
              
              {/* Daily Rate Calculation and Controls */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                {/* Minimum Wage Toggle */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="minimum-wage"
                      checked={payrollData.is_minimum_wage}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        is_minimum_wage: e.target.checked,
                        tax_enabled: e.target.checked ? false : true // Disable tax when minimum wage is enabled
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="minimum-wage"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.is_minimum_wage 
                          ? 'border-orange-500 bg-orange-500' 
                          : 'border-gray-300 bg-white hover:border-orange-400'
                      }`}
                    >
                      {payrollData.is_minimum_wage && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <Label htmlFor="minimum-wage" className="cursor-pointer">Minimum Wage</Label>
                </div>

                {/* Daily Rate Formula Buttons */}
                <div className="flex items-center space-x-4">
                  <Label className="text-sm text-gray-600">Daily Rate Formula:</Label>
                  
                  {/* 313 Formula Button */}
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => calculateDailyRate('313')}
                      className={`flex items-center justify-center w-8 h-8 rounded-full border-2 cursor-pointer transition-all duration-200 text-sm font-semibold ${
                        dailyRateFormula === '313'
                          ? 'border-blue-500 bg-blue-500 text-white' 
                          : 'border-gray-300 bg-white text-gray-700 hover:border-blue-400 hover:bg-blue-50'
                      }`}
                      title="Calculate daily rate using 313 formula: (salary × 12) ÷ 313"
                    >
                      313
                    </button>
                  </div>
                  
                  {/* 261 Formula Button */}
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => calculateDailyRate('261')}
                      className={`flex items-center justify-center w-8 h-8 rounded-full border-2 cursor-pointer transition-all duration-200 text-sm font-semibold ${
                        dailyRateFormula === '261'
                          ? 'border-green-500 bg-green-500 text-white' 
                          : 'border-gray-300 bg-white text-gray-700 hover:border-green-400 hover:bg-green-50'
                      }`}
                      title="Calculate daily rate using 261 formula: (salary × 12) ÷ 261"
                    >
                      261
                    </button>
                  </div>
                </div>

                {/* Daily Rate Display */}
                <div className="flex items-center space-x-2">
                  <Label className="text-sm text-gray-600">Daily Rate:</Label>
                  <div className={`px-3 py-1 rounded-lg border text-sm font-medium ${
                    calculatedDailyRate > 0 
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                      : 'bg-gray-50 border-gray-200 text-gray-500'
                  }`}>
                    {calculatedDailyRate > 0 ? `₱${calculatedDailyRate.toFixed(2)}` : 'Not calculated'}
                    {dailyRateFormula && (
                      <span className="ml-1 text-xs">({dailyRateFormula})</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Leave Credits */}
            <div>
              <Label>Leave Credits</Label>
              <Input
                type="number"
                placeholder="Enter leave credits"
                value={payrollData.leave_credits}
                onChange={(e) => setPayrollData({...payrollData, leave_credits: e.target.value})}
              />
            </div>

            {/* Allowances */}
            <div>
              <Label className="text-base font-medium">Allowances</Label>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <div>
                  <Label>MF</Label>
                  <Input
                    type="number"
                    placeholder="MF allowance"
                    value={payrollData.allowances.mf}
                    onChange={(e) => setPayrollData({
                      ...payrollData, 
                      allowances: {...payrollData.allowances, mf: e.target.value}
                    })}
                  />
                </div>
                <div>
                  <Label>Gas Allowance</Label>
                  <Input
                    type="number"
                    placeholder="Gas allowance"
                    value={payrollData.allowances.gas_allowance}
                    onChange={(e) => setPayrollData({
                      ...payrollData, 
                      allowances: {...payrollData.allowances, gas_allowance: e.target.value}
                    })}
                  />
                </div>
                <div>
                  <Label>Load Allowance</Label>
                  <Input
                    type="number"
                    placeholder="Load allowance"
                    value={payrollData.allowances.load_allowance}
                    onChange={(e) => setPayrollData({
                      ...payrollData, 
                      allowances: {...payrollData.allowances, load_allowance: e.target.value}
                    })}
                  />
                </div>
                <div>
                  <Label>Housing Allowance</Label>
                  <Input
                    type="number"
                    placeholder="Housing allowance"
                    value={payrollData.allowances.housing_allowance}
                    onChange={(e) => setPayrollData({
                      ...payrollData, 
                      allowances: {...payrollData.allowances, housing_allowance: e.target.value}
                    })}
                  />
                </div>
              </div>
            </div>

            {/* Deductions */}
            <div>
              <Label className="text-base font-medium">Deductions</Label>
              <div className="grid grid-cols-2 gap-4 mt-2">
                {/* Tax Deduction (Read-only) */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <div
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 transition-all duration-200 ${
                        payrollData.is_minimum_wage 
                          ? 'border-gray-300 bg-gray-100' 
                          : payrollData.tax_enabled 
                            ? 'border-green-500 bg-green-500' 
                            : 'border-gray-300 bg-white'
                      }`}
                    >
                      {payrollData.tax_enabled && !payrollData.is_minimum_wage && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Label className={payrollData.is_minimum_wage ? 'text-gray-400' : ''}>
                      Tax (Auto)
                    </Label>
                    <button
                      type="button"
                      onClick={() => setShowTaxInfoModal(true)}
                      className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-100 hover:bg-blue-200 text-blue-600 transition-colors duration-200"
                      title="View BIR Withholding Tax Table"
                    >
                      <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* SSS Deduction */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="sss"
                      checked={payrollData.deductions.sss}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        deductions: {...payrollData.deductions, sss: e.target.checked}
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="sss"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.deductions.sss 
                          ? 'border-blue-500 bg-blue-500' 
                          : 'border-gray-300 bg-white hover:border-blue-400'
                      }`}
                    >
                      {payrollData.deductions.sss && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Label htmlFor="sss" className="cursor-pointer">SSS</Label>
                    <button
                      type="button"
                      onClick={() => setShowSSSInfoModal(true)}
                      className="flex items-center justify-center w-4 h-4 rounded-full bg-blue-100 hover:bg-blue-200 text-blue-600 transition-colors duration-200"
                      title="View SSS Deduction Brackets"
                    >
                      <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* PhilHealth Deduction */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="phic"
                      checked={payrollData.deductions.phic}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        deductions: {...payrollData.deductions, phic: e.target.checked}
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="phic"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.deductions.phic 
                          ? 'border-red-500 bg-red-500' 
                          : 'border-gray-300 bg-white hover:border-red-400'
                      }`}
                    >
                      {payrollData.deductions.phic && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Label htmlFor="phic" className="cursor-pointer">PhilHealth</Label>
                    <button
                      type="button"
                      onClick={() => setShowPhilHealthInfoModal(true)}
                      className="flex items-center justify-center w-4 h-4 rounded-full bg-red-100 hover:bg-red-200 text-red-600 transition-colors duration-200"
                      title="View PhilHealth Deduction Formula"
                    >
                      <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* HDMF Deduction */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="hdmf"
                      checked={payrollData.deductions.hdmf}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        deductions: {...payrollData.deductions, hdmf: e.target.checked}
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="hdmf"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.deductions.hdmf 
                          ? 'border-purple-500 bg-purple-500' 
                          : 'border-gray-300 bg-white hover:border-purple-400'
                      }`}
                    >
                      {payrollData.deductions.hdmf && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Label htmlFor="hdmf" className="cursor-pointer">HDMF (Pag-IBIG)</Label>
                    <button
                      type="button"
                      onClick={() => setShowHDMFInfoModal(true)}
                      className="flex items-center justify-center w-4 h-4 rounded-full bg-purple-100 hover:bg-purple-200 text-purple-600 transition-colors duration-200"
                      title="View HDMF Deduction Information"
                    >
                      <svg className="w-2 h-2" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end space-x-2 pt-4">
              <Button
                variant="outline"
                onClick={() => {
                  setSelectedHRISEmployee(null);
                  setSearchEmployeeQuery('');
                  setPayrollData({
                    employee_id: '',
                    salary: '',
                    is_minimum_wage: false,
                    tax_enabled: true, // Reset to default (enabled)
                    leave_credits: '',
                    allowances: { mf: '', gas_allowance: '', load_allowance: '', housing_allowance: '' },
                    deductions: { sss: false, phic: false, hdmf: false }
                  });
                }}
              >
                Cancel
              </Button>
              <Button 
                className="bg-indigo-600 hover:bg-indigo-700"
                onClick={handleCreatePayrollEmployee}
              >
                Register Employee
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );

  const renderEmployeeManagement = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Employee Management</h2>
          <p className="text-gray-600">Manage payroll employees and their details</p>
        </div>
        <Button 
          onClick={() => setIsNewEmployeeModalOpen(true)}
          className="bg-indigo-600 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4 mr-2" />
          New Employee
        </Button>
      </div>

      <Card className="glass shadow-lg border-0">
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200">
                  <th className="text-left p-4 font-medium text-gray-900">Employee</th>
                  <th className="text-left p-4 font-medium text-gray-900">ID</th>
                  <th className="text-left p-4 font-medium text-gray-900">Branch</th>
                  <th className="text-left p-4 font-medium text-gray-900">Salary</th>
                  <th className="text-left p-4 font-medium text-gray-900">Wage Type</th>
                  <th className="text-left p-4 font-medium text-gray-900">Status</th>
                  <th className="text-left p-4 font-medium text-gray-900">Actions</th>
                </tr>
              </thead>
              <tbody>
                {payrollEmployees.length > 0 ? (
                  payrollEmployees.map((employee, index) => (
                    <tr key={employee.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-gray-900">{employee.full_name}</div>
                        <div className="text-sm text-gray-600">{employee.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                        {employee.employee_id}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                        {employee.branch}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                        ₱{parseFloat(employee.salary || 0).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          employee.is_minimum_wage 
                            ? 'bg-orange-100 text-orange-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {employee.is_minimum_wage ? 'Minimum' : 'Above Minimum'}
                        </span>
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
                          onClick={() => handleEditPayrollEmployee(employee)}
                          title="Edit Employee"
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="ghost" 
                          className="text-red-600 hover:text-red-800"
                          onClick={() => handleDeletePayrollEmployee(employee)}
                          title="Delete Employee"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="7" className="px-6 py-8 text-center">
                      <div className="flex flex-col items-center">
                        <Users className="h-12 w-12 text-gray-400 mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">No payroll employees yet</h3>
                        <p className="text-gray-500">Start by registering employees through the New Employee tab.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  const renderPayrollAttendance = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Generate Payroll Report</h2>
        <p className="text-gray-600">Generate attendance data and payslips with late and undertime tracking</p>
      </div>

      {/* Filters */}
      <Card className="glass shadow-lg border-0">
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label>Employee Name or ID#</Label>
              <Input
                placeholder="Enter employee name or ID"
                value={payrollAttendanceFilters.name}
                onChange={(e) => setPayrollAttendanceFilters({
                  ...payrollAttendanceFilters, 
                  name: e.target.value
                })}
              />
            </div>
            <div>
              <Label>Start Date</Label>
              <Input
                type="date"
                value={payrollAttendanceFilters.start_date}
                onChange={(e) => setPayrollAttendanceFilters({
                  ...payrollAttendanceFilters, 
                  start_date: e.target.value
                })}
              />
            </div>
            <div>
              <Label>End Date</Label>
              <Input
                type="date"
                value={payrollAttendanceFilters.end_date}
                onChange={(e) => setPayrollAttendanceFilters({
                  ...payrollAttendanceFilters, 
                  end_date: e.target.value
                })}
              />
            </div>
            <div>
              <Label>Branch</Label>
              <Select
                value={payrollAttendanceFilters.branch}
                onValueChange={(value) => setPayrollAttendanceFilters({
                  ...payrollAttendanceFilters, 
                  branch: value
                })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Branches</SelectItem>
                  {getUniqueBranches().map(branch => (
                    <SelectItem key={branch} value={branch}>{branch}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex space-x-2 mt-4">
            <Button 
              onClick={fetchPayrollAttendanceData}
              disabled={isLoadingPayrollAttendance}
              className="bg-indigo-600 hover:bg-indigo-700"
            >
              {isLoadingPayrollAttendance ? 'Loading...' : 'Apply Filters'}
            </Button>
            <Button variant="outline">
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
            <Button variant="outline">
              <Download className="h-4 w-4 mr-2" />
              Export
            </Button>
            {/* Payslip Button - Only show when name/ID filter is filled */}
            {payrollAttendanceFilters.name && (
              <Button 
                variant="outline"
                onClick={() => {
                  setIsPayslipModalOpen(true);
                  fetchAndCalculatePayslip();
                }}
                className="bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
              >
                <FileText className="h-4 w-4 mr-2" />
                Payslip
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      <Card className="glass shadow-lg border-0">
        <CardContent>
          {!payrollAttendanceFilters.start_date || !payrollAttendanceFilters.end_date ? (
            <div className="text-center py-12">
              <CalendarCheck className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No date range selected</h3>
              <p className="text-gray-500">Please select start and end dates to view attendance analytics</p>
            </div>
          ) : isLoadingPayrollAttendance ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">Loading Attendance Data</h3>
              <p className="text-gray-500">Fetching and analyzing payroll attendance records...</p>
            </div>
          ) : payrollAttendanceAnalytics.total_employees === 0 && payrollAttendanceData.length === 0 ? (
            <div className="text-center py-12">
              <CalendarCheck className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No attendance data found</h3>
              <p className="text-gray-500">No payroll employee attendance records found for the selected date range</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Analytics Cards - Compressed */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <Card className="bg-green-50 border-green-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-green-700">Days Present</p>
                        <p className="text-lg font-bold text-green-900">{payrollAttendanceAnalytics.days_present}</p>
                        <p className="text-xs text-green-600">Working: {payrollAttendanceAnalytics.working_days}</p>
                      </div>
                      <CalendarCheck className="h-6 w-6 text-green-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-red-50 border-red-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-red-700">Days Absent</p>
                        <p className="text-lg font-bold text-red-900">{payrollAttendanceAnalytics.days_absent}</p>
                      </div>
                      <Calendar className="h-6 w-6 text-red-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-orange-50 border-orange-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-orange-700">Late Minutes</p>
                        <p className="text-lg font-bold text-orange-900">{payrollAttendanceAnalytics.total_minutes_late}</p>
                        <p className="text-xs text-orange-600">≈ {Math.round(payrollAttendanceAnalytics.total_minutes_late / 60 * 100) / 100}h</p>
                      </div>
                      <Clock className="h-6 w-6 text-orange-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-purple-50 border-purple-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-purple-700">Undertime</p>
                        <p className="text-lg font-bold text-purple-900">{payrollAttendanceAnalytics.total_minutes_undertime}</p>
                        <p className="text-xs text-purple-600">≈ {Math.round(payrollAttendanceAnalytics.total_minutes_undertime / 60 * 100) / 100}h</p>
                      </div>
                      <Clock className="h-6 w-6 text-purple-600" />
                    </div>
                  </CardContent>
                </Card>
                
                <Card className="bg-blue-50 border-blue-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-blue-700">Daily Rate</p>
                        <p className="text-lg font-bold text-blue-900">₱{payrollAttendanceAnalytics.daily_rate.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                        <p className="text-xs text-blue-600">313 formula</p>
                      </div>
                      <Users className="h-6 w-6 text-blue-600" />
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-emerald-50 border-emerald-200">
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-emerald-700">Total Gross</p>
                        <p className="text-lg font-bold text-emerald-900">₱{payrollAttendanceAnalytics.total_gross_pay.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                        <p className="text-xs text-emerald-600">Daily rate × Present days</p>
                      </div>
                      <FileText className="h-6 w-6 text-emerald-600" />
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Detailed Attendance Table */}
              {payrollAttendanceData.length > 0 && (
                <Card className="mt-6">
                  <CardHeader>
                    <CardTitle>Detailed Attendance Records</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-gray-200">
                            <th className="text-left p-4 font-medium text-gray-900">Employee</th>
                            <th className="text-left p-4 font-medium text-gray-900">Date</th>
                            <th className="text-left p-4 font-medium text-gray-900">Type</th>
                            <th className="text-left p-4 font-medium text-gray-900">Time</th>
                            <th className="text-left p-4 font-medium text-gray-900">Status</th>
                            <th className="text-left p-4 font-medium text-gray-900">Late (mins)</th>
                            <th className="text-left p-4 font-medium text-gray-900">Undertime (mins)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {payrollAttendanceData.slice(0, 50).map((record, index) => {
                            // Extract date and time from timestamp
                            const recordDate = record.timestamp ? record.timestamp.split('T')[0] : 'N/A';
                            const recordTime = record.timestamp ? record.timestamp.split('T')[1]?.split('.')[0] : 'N/A';
                            
                            return (
                            <tr key={`${record.user_id}-${record.timestamp}-${record.type}-${index}`} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors`}>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <div className="font-medium text-gray-900">{record.user_name}</div>
                                <div className="text-sm text-gray-600">{record.user_id}</div>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                                {recordDate}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                  record.type === 'time_in' 
                                    ? 'bg-green-100 text-green-800' 
                                    : 'bg-blue-100 text-blue-800'
                                }`}>
                                  {record.type === 'time_in' ? 'Time In' : 'Time Out'}
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-gray-600">
                                {recordTime}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap">
                                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                  record.status === 'on_time' 
                                    ? 'bg-green-100 text-green-800' 
                                    : record.status === 'late'
                                    ? 'bg-orange-100 text-orange-800'
                                    : record.status === 'undertime'
                                    ? 'bg-purple-100 text-purple-800'
                                    : 'bg-gray-100 text-gray-800'
                                }`}>
                                  {record.status || 'Normal'}
                                </span>
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-center">
                                {record.late_minutes > 0 ? (
                                  <span className="text-orange-600 font-medium">{record.late_minutes}</span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                              <td className="px-6 py-4 whitespace-nowrap text-center">
                                {record.undertime_minutes > 0 ? (
                                  <span className="text-purple-600 font-medium">{record.undertime_minutes}</span>
                                ) : (
                                  <span className="text-gray-400">-</span>
                                )}
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {payrollAttendanceData.length > 50 && (
                        <div className="text-center py-4 text-gray-500 text-sm">
                          Showing first 50 records out of {payrollAttendanceData.length} total records
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  // Employee Running Status Content
  const renderEmployeeRunningStatus = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Employee Running Status</h2>
        <p className="text-gray-600">View comprehensive running statistics for individual employees</p>
      </div>

      {/* Employee Search */}
      <Card className="glass shadow-lg border-0">
        <CardHeader>
          <CardTitle>Search Employee</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Employee Name or ID Number</Label>
            <Input
              placeholder="Enter employee name or ID number to view statistics..."
              value={employeeStatusFilters.employee_query}
              onChange={(e) => setEmployeeStatusFilters({
                ...employeeStatusFilters, 
                employee_query: e.target.value
              })}
            />
          </div>
          
          {employeeStatusFilters.employee_query && (
            <div className="space-y-2">
              <Label>Search Results</Label>
              <div className="max-h-40 overflow-y-auto border rounded-lg">
                {employees
                  .filter(emp => 
                    (emp.full_name?.toLowerCase().includes(employeeStatusFilters.employee_query.toLowerCase())) ||
                    (emp.employee_id?.toLowerCase().includes(employeeStatusFilters.employee_query.toLowerCase()))
                  )
                  .map(employee => (
                    <div
                      key={employee.id}
                      onClick={() => {
                        setSelectedStatusEmployee(employee);
                        calculateEmployeeRunningStats(employee);
                      }}
                      className={`p-3 cursor-pointer hover:bg-gray-50 border-b ${
                        selectedStatusEmployee?.id === employee.id ? 'bg-indigo-50' : ''
                      }`}
                    >
                      <div className="font-medium">{employee.full_name}</div>
                      <div className="text-sm text-gray-500">
                        ID: {employee.employee_id} | {employee.email} | {employee.branch}
                      </div>
                    </div>
                  ))
                }
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Employee Running Statistics */}
      {!selectedStatusEmployee ? (
        <Card className="glass shadow-lg border-0">
          <CardContent className="py-12">
            <div className="text-center">
              <BarChart3 className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Employee Selected</h3>
              <p className="text-gray-500">Please search and select an employee to view their running status</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {/* Employee Info Header */}
          <Card className="glass shadow-lg border-0 bg-indigo-50 border-indigo-200">
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <div className="flex-shrink-0">
                  <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center">
                    <span className="text-2xl font-bold text-white">
                      {selectedStatusEmployee.full_name?.charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-bold text-indigo-800">{selectedStatusEmployee.full_name}</h3>
                  <p className="text-indigo-600">ID: {selectedStatusEmployee.employee_id}</p>
                  <p className="text-indigo-600">{selectedStatusEmployee.email}</p>
                  <p className="text-indigo-600">Branch: {selectedStatusEmployee.branch}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Running Statistics Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {/* Present Days */}
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-green-700">Total Present Days</p>
                    <p className="text-3xl font-bold text-green-900">{employeeRunningStats.present_days}</p>
                    <p className="text-xs text-green-600">Overall attendance</p>
                  </div>
                  <CalendarCheck className="h-8 w-8 text-green-600" />
                </div>
              </CardContent>
            </Card>

            {/* Absent Days */}
            <Card className="bg-red-50 border-red-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-red-700">Total Absent Days</p>
                    <p className="text-3xl font-bold text-red-900">{employeeRunningStats.absent_days}</p>
                    <p className="text-xs text-red-600">Days missed</p>
                  </div>
                  <Calendar className="h-8 w-8 text-red-600" />
                </div>
              </CardContent>
            </Card>

            {/* Late Minutes */}
            <Card className="bg-orange-50 border-orange-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-orange-700">Total Late Minutes</p>
                    <p className="text-3xl font-bold text-orange-900">{employeeRunningStats.total_lates}</p>
                    <p className="text-xs text-orange-600">≈ {Math.round(employeeRunningStats.total_lates / 60 * 100) / 100} hours</p>
                  </div>
                  <Clock className="h-8 w-8 text-orange-600" />
                </div>
              </CardContent>
            </Card>

            {/* Undertime Minutes */}
            <Card className="bg-purple-50 border-purple-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-purple-700">Total Undertime Minutes</p>
                    <p className="text-3xl font-bold text-purple-900">{employeeRunningStats.total_undertime}</p>
                    <p className="text-xs text-purple-600">≈ {Math.round(employeeRunningStats.total_undertime / 60 * 100) / 100} hours</p>
                  </div>
                  <Clock className="h-8 w-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>

            {/* Total Deductions */}
            <Card className="bg-gray-50 border-gray-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-700">Total Deductions</p>
                    <p className="text-3xl font-bold text-gray-900">₱{employeeRunningStats.total_deductions.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                    <p className="text-xs text-gray-600">All deductions combined</p>
                  </div>
                  <FileText className="h-8 w-8 text-gray-600" />
                </div>
              </CardContent>
            </Card>

            {/* Net Salary */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-blue-700">Net Salary</p>
                    <p className="text-3xl font-bold text-blue-900">₱{employeeRunningStats.net_salary.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                    <p className="text-xs text-blue-600">After all deductions</p>
                  </div>
                  <Users className="h-8 w-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Summary Card */}
          <Card className="bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-200">
            <CardHeader>
              <CardTitle className="text-indigo-800">Employee Performance Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="font-semibold text-indigo-700 mb-2">Attendance Overview</h4>
                  <div className="space-y-1 text-sm">
                    <p className="flex justify-between">
                      <span>Present Days:</span>
                      <span className="font-medium text-green-600">{employeeRunningStats.present_days}</span>
                    </p>
                    <p className="flex justify-between">
                      <span>Absent Days:</span>
                      <span className="font-medium text-red-600">{employeeRunningStats.absent_days}</span>
                    </p>
                    <p className="flex justify-between">
                      <span>Attendance Rate:</span>
                      <span className="font-medium text-indigo-600">
                        {employeeRunningStats.present_days + employeeRunningStats.absent_days > 0 
                          ? Math.round((employeeRunningStats.present_days / (employeeRunningStats.present_days + employeeRunningStats.absent_days)) * 100) 
                          : 0}%
                      </span>
                    </p>
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-indigo-700 mb-2">Financial Overview</h4>
                  <div className="space-y-1 text-sm">
                    <p className="flex justify-between">
                      <span>Total Deductions:</span>
                      <span className="font-medium text-red-600">₱{employeeRunningStats.total_deductions.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </p>
                    <p className="flex justify-between">
                      <span>Net Salary:</span>
                      <span className="font-medium text-green-600">₱{employeeRunningStats.net_salary.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );

  // Payroll Database Content
  const renderPayrollDatabase = () => (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Payroll Database</h2>
        <p className="text-gray-600">Comprehensive payroll data and records management</p>
      </div>

      <Card className="glass shadow-lg border-0">
        <CardContent className="py-12">
          <div className="text-center">
            <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Payroll Database</h3>
            <p className="text-gray-500">Database functionality coming soon...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  // Employees Content
  const renderEmployees = () => (
    <div className="h-full flex flex-col">
      {/* Fixed Header Section */}
      <div className="flex-shrink-0 mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Employee Management</h2>
            <p className="text-gray-600">Manage employee accounts and information</p>
          </div>
          <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-indigo-600 hover:bg-indigo-700">
                <Plus className="h-4 w-4 mr-2" />
                Add Employee
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Employee</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleCreateEmployee} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Full Name</Label>
                    <Input
                      value={newEmployee.full_name}
                      onChange={(e) => setNewEmployee({...newEmployee, full_name: e.target.value})}
                      required
                    />
                  </div>
                  <div>
                    <Label>Employee ID</Label>
                    <Input
                      value={newEmployee.employee_id}
                      onChange={(e) => setNewEmployee({...newEmployee, employee_id: e.target.value})}
                    />
                  </div>
                </div>
                
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    value={newEmployee.email}
                    onChange={(e) => setNewEmployee({...newEmployee, email: e.target.value})}
                    required
                  />
                </div>
                
                <div>
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={newEmployee.password}
                    onChange={(e) => setNewEmployee({...newEmployee, password: e.target.value})}
                    required
                  />
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Branch</Label>
                    <Input
                      value={newEmployee.branch}
                      onChange={(e) => setNewEmployee({...newEmployee, branch: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label>Position</Label>
                    <Input
                      value={newEmployee.position}
                      onChange={(e) => setNewEmployee({...newEmployee, position: e.target.value})}
                    />
                  </div>
                  <div>
                    <Label>Department</Label>
                    <Input
                      value={newEmployee.department}
                      onChange={(e) => setNewEmployee({...newEmployee, department: e.target.value})}
                    />
                  </div>
                </div>
                
                <div className="flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateDialogOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                    Add Employee
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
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
      </div>

      {/* Fixed Header + Scrollable Table */}
      <div className="flex-1 min-h-0">
        <Card className="glass shadow-lg border-0 h-full flex flex-col">
          <CardHeader className="flex-shrink-0 pb-0">
            <CardTitle>Employee Directory</CardTitle>
            <CardDescription>
              Showing {getFilteredEmployees().length} of {employees.length} employees
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 p-0 flex flex-col">
            {/* Fixed Table Header */}
            <div className="flex-shrink-0 border-b bg-gray-50">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Name</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Email</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Employee ID</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Branch</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Position</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Department</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Status</th>
                    <th className="text-left p-4 font-medium text-gray-900 bg-gray-50">Actions</th>
                  </tr>
                </thead>
              </table>
            </div>
            
            {/* Scrollable Table Body */}
            <div className="flex-1 overflow-auto">
              <table className="w-full border-collapse">
                <tbody>
                  {getFilteredEmployees().length > 0 ? (
                    getFilteredEmployees().map((employee, index) => (
                      <tr key={employee.id} className={`${index % 2 === 0 ? 'bg-white bg-opacity-30' : 'bg-gray-50 bg-opacity-30'} hover:bg-indigo-50 hover:bg-opacity-50 transition-colors border-b border-gray-100`}>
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
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Edit Employee Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
        setIsEditDialogOpen(open);
        if (!open) {
          setSelectedEmployee(null);
          setNewPassword('');
          setConfirmPassword('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
          </DialogHeader>
          {selectedEmployee && (
            <form onSubmit={handleUpdateEmployee} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Full Name</Label>
                  <Input
                    value={selectedEmployee.full_name}
                    onChange={(e) => setSelectedEmployee({...selectedEmployee, full_name: e.target.value})}
                    required
                  />
                </div>
                <div>
                  <Label>Employee ID</Label>
                  <Input
                    value={selectedEmployee.employee_id || ''}
                    onChange={(e) => setSelectedEmployee({...selectedEmployee, employee_id: e.target.value})}
                  />
                </div>
              </div>
              
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={selectedEmployee.email}
                  onChange={(e) => setSelectedEmployee({...selectedEmployee, email: e.target.value})}
                  required
                />
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Branch</Label>
                  <Input
                    value={selectedEmployee.branch || ''}
                    onChange={(e) => setSelectedEmployee({...selectedEmployee, branch: e.target.value})}
                  />
                </div>
                <div>
                  <Label>Position</Label>
                  <Input
                    value={selectedEmployee.position || ''}
                    onChange={(e) => setSelectedEmployee({...selectedEmployee, position: e.target.value})}
                  />
                </div>
                <div>
                  <Label>Department</Label>
                  <Input
                    value={selectedEmployee.department || ''}
                    onChange={(e) => setSelectedEmployee({...selectedEmployee, department: e.target.value})}
                  />
                </div>
              </div>
              
              {/* Password Section */}
              <div className="border-t pt-4 mt-4">
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Change Password (Optional)</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>New Password</Label>
                    <Input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Leave blank to keep current password"
                      minLength={6}
                    />
                  </div>
                  <div>
                    <Label>Confirm New Password</Label>
                    <Input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      minLength={6}
                    />
                  </div>
                </div>
                {newPassword && newPassword.length > 0 && newPassword.length < 6 && (
                  <p className="text-red-500 text-xs mt-1">Password must be at least 6 characters long</p>
                )}
                {newPassword && confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-red-500 text-xs mt-1">Passwords do not match</p>
                )}
              </div>
              
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsEditDialogOpen(false);
                    setSelectedEmployee(null);
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );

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
              <h1 className="text-lg font-semibold text-gray-900">iSource Suites</h1>
            </div>
          </div>
        </div>

        <nav className="p-4 space-y-2">
          {/* HRIS Dropdown - Show only if user has HRIS access or is super admin */}
          {(user.is_super_admin || user.permissions?.hris_access) && (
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
                    onClick={() => setActiveMenuItem('dashboard')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'dashboard' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Home className="h-3 w-3" />
                    Dashboard
                  </button>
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
          )}

          {/* Payroll Dropdown - Show only if user has Payroll access or is super admin */}
          {(user.is_super_admin || user.permissions?.payroll_access) && (
            <div className="mt-2">
              <button
                onClick={() => setIsPayrollOpen(!isPayrollOpen)}
                className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-left transition-colors text-gray-700 hover:bg-gray-100"
              >
                <div className="flex items-center gap-3">
                  <FileText className="h-4 w-4" />
                  Payroll
                </div>
                {isPayrollOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </button>
              
              {isPayrollOpen && (
                <div className="ml-6 mt-2 space-y-1">
                  <button
                    onClick={() => setActiveMenuItem('payroll-dashboard')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'payroll-dashboard' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Home className="h-3 w-3" />
                    Dashboard
                  </button>
                  <button
                    onClick={() => setActiveMenuItem('employee-management')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'employee-management' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Users className="h-3 w-3" />
                    Employee Management
                  </button>
                  <button
                    onClick={() => setActiveMenuItem('payroll-attendance')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'payroll-attendance' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <CalendarCheck className="h-3 w-3" />
                    Generate
                  </button>
                  <button
                    onClick={() => setActiveMenuItem('payroll-database')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'payroll-database' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <FileText className="h-3 w-3" />
                    Payroll Database
                  </button>
                  <button
                    onClick={() => setActiveMenuItem('employee-running-status')}
                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-sm transition-colors ${
                      activeMenuItem === 'employee-running-status' 
                        ? 'bg-indigo-50 text-indigo-600 border-l-2 border-indigo-400' 
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <BarChart3 className="h-3 w-3" />
                    Employee Running Status
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Settings Menu - Only visible to Super Admin */}
          {user.is_super_admin && (
            <div className="border-t border-gray-200 pt-4">
              <button
                onClick={() => setActiveMenuItem('settings')}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors ${
                  activeMenuItem === 'settings' 
                    ? 'bg-indigo-100 text-indigo-700 border-l-4 border-indigo-500' 
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </div>
          )}
        </nav>

        {/* User Info & Logout */}
        <div className="absolute bottom-0 left-0 right-0 w-64 p-4 border-t border-gray-200 bg-white">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-900">{user.full_name}</p>
              <p className="text-xs text-gray-500">
                {user.is_super_admin ? 'Super Administrator' : 'Administrator'}
              </p>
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
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-6 py-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {activeMenuItem === 'dashboard' && 'Attendance Monitoring Dashboard'}
                {activeMenuItem === 'attendance' && 'Attendance by Branch'}
                {activeMenuItem === 'reports' && 'Attendance Reports'}
                {activeMenuItem === 'schedules' && 'Employee Schedules'}
                {activeMenuItem === 'employees' && 'Employee Management'}
                {activeMenuItem === 'settings' && 'System Settings'}
                {activeMenuItem === 'payroll-dashboard' && 'Payroll Dashboard'}
                {activeMenuItem === 'new-employee' && 'New Employee Registration'}
                {activeMenuItem === 'employee-management' && 'Payroll Employee Management'}
                {activeMenuItem === 'payroll-attendance' && 'Payroll Attendance Report'}
                {activeMenuItem === 'payslip' && 'Payslip Management'}
              </h1>
              <p className="text-gray-600">
                {activeMenuItem === 'dashboard' && 'Monitor employee attendance and track daily activities'}
                {activeMenuItem === 'attendance' && 'View real-time attendance status by branch'}
                {activeMenuItem === 'reports' && 'Generate and export attendance reports'}
                {activeMenuItem === 'schedules' && 'Manage employee work schedules'}
                {activeMenuItem === 'employees' && 'Manage employee information and profiles'}
                {activeMenuItem === 'settings' && 'Configure system settings and admin accounts'}
                {activeMenuItem === 'payroll-dashboard' && 'Overview of payroll system and employee management'}
                {activeMenuItem === 'new-employee' && 'Register existing HRIS employees for payroll'}
                {activeMenuItem === 'employee-management' && 'Manage payroll employee information'}
                {activeMenuItem === 'payroll-attendance' && 'Payroll-specific attendance tracking and reports'}
                {activeMenuItem === 'payslip' && 'Generate and manage employee payslips'}
              </p>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-500">
                {new Date().toLocaleString('en-US', { 
                  timeZone: 'Asia/Taipei',
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
                })} (Asia/Taipei UTC+8)
              </span>
            </div>
          </div>
        </header>

        {/* Content Area with proper height constraints */}
        <div className="flex-1 min-h-0 p-6">
          {activeMenuItem === 'dashboard' && renderDashboard()}
          {activeMenuItem === 'attendance' && renderAttendanceByBranch()}
          {activeMenuItem === 'reports' && renderReports()}
          {activeMenuItem === 'schedules' && renderSchedules()}
          {activeMenuItem === 'employees' && renderEmployees()}
          {activeMenuItem === 'settings' && renderSettings()}
          {activeMenuItem === 'payroll-dashboard' && renderPayrollDashboard()}
          {activeMenuItem === 'new-employee' && renderNewEmployee()}
          {activeMenuItem === 'employee-management' && renderEmployeeManagement()}
          {activeMenuItem === 'payroll-attendance' && renderPayrollAttendance()}
          {activeMenuItem === 'employee-running-status' && renderEmployeeRunningStatus()}
        </div>
      </div>

      {/* Edit Attendance Dialog */}
      <Dialog open={isEditAttendanceDialogOpen} onOpenChange={setIsEditAttendanceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Attendance Record</DialogTitle>
          </DialogHeader>
          {selectedAttendance && (
            <form onSubmit={handleUpdateAttendance} className="space-y-4">
              <div className="space-y-2">
                <Label>Employee</Label>
                <Input value={selectedAttendance.user_name} disabled />
              </div>
              
              <div className="space-y-2">
                <Label>Date & Time</Label>
                <Input value={`${formatDateFromBackend(selectedAttendance.timestamp)} ${formatTimestampFromBackend(selectedAttendance.timestamp)}`} disabled />
              </div>
              
              <div className="space-y-2">
                <Label>Type</Label>
                <Select
                  value={selectedAttendance.type}
                  onValueChange={(value) => setSelectedAttendance({...selectedAttendance, type: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="time_in">Time In</SelectItem>
                    <SelectItem value="time_out">Time Out</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Comment</Label>
                <Textarea
                  value={selectedAttendance.comment || ''}
                  onChange={(e) => setSelectedAttendance({...selectedAttendance, comment: e.target.value})}
                  placeholder="Add a comment..."
                />
              </div>
              
              <div className="flex justify-end space-x-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditAttendanceDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                  Update Record
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Photo Modal */}
      <PhotoModal 
        isOpen={isPhotoModalOpen}
        onClose={() => {
          setIsPhotoModalOpen(false);
          setSelectedPhotoRecord(null);
        }}
        record={selectedPhotoRecord}
      />

      {/* Comment Details Modal */}
      <Dialog open={isCommentModalOpen} onOpenChange={setIsCommentModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Comment Details</DialogTitle>
          </DialogHeader>
          {selectedCommentRecord && (
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <span className="text-sm font-medium text-gray-600">Employee:</span>
                    <p className="text-sm text-gray-900">{selectedCommentRecord.user_name}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Date & Time:</span>
                    <p className="text-sm text-gray-900">
                      {formatDateFromBackend(selectedCommentRecord.timestamp)} at {formatTimestampFromBackend(selectedCommentRecord.timestamp)}
                    </p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Type:</span>
                    <p className="text-sm text-gray-900">{selectedCommentRecord.type.replace('_', ' ').toUpperCase()}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600">Status:</span>
                    <p className="text-sm text-gray-900">{selectedCommentRecord.status?.toUpperCase() || 'N/A'}</p>
                  </div>
                </div>
              </div>
              
              <div>
                <span className="text-sm font-medium text-gray-600">Full Comment:</span>
                <div className="mt-2 p-4 bg-white border border-gray-200 rounded-lg">
                  <p className="text-sm text-gray-900 whitespace-pre-wrap">
                    {selectedCommentRecord.comment || 'No comment provided'}
                  </p>
                </div>
              </div>

              {selectedCommentRecord.location && (
                <div>
                  <span className="text-sm font-medium text-gray-600">Location Details:</span>
                  <div className="mt-2 p-4 bg-white border border-gray-200 rounded-lg">
                    <p className="text-sm text-gray-900">
                      <strong>Address:</strong> {selectedCommentRecord.location.address || 'Unknown Address'}
                    </p>
                    {selectedCommentRecord.location.latitude && selectedCommentRecord.location.longitude && (
                      <p className="text-sm text-gray-600 mt-1">
                        <strong>Coordinates:</strong> {selectedCommentRecord.location.latitude.toFixed(6)}, {selectedCommentRecord.location.longitude.toFixed(6)}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <Button 
                  onClick={() => setIsCommentModalOpen(false)}
                  variant="outline"
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Payroll Employee Dialog */}
      <Dialog open={isEditPayrollDialogOpen} onOpenChange={setIsEditPayrollDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-indigo-700">
              Edit Payroll Employee
            </DialogTitle>
          </DialogHeader>
          {editingPayrollEmployee && (
            <form onSubmit={handleUpdatePayrollEmployee} className="space-y-6">
              {/* Employee Info (Read-only) */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-800 mb-2">Employee Information</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-600">Name:</span> {editingPayrollEmployee.full_name}
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Email:</span> {editingPayrollEmployee.email}
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Branch:</span> {editingPayrollEmployee.branch}
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Position:</span> {editingPayrollEmployee.position}
                  </div>
                </div>
              </div>

              {/* Salary Information */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="edit-salary">Monthly Salary (₱)</Label>
                  <Input
                    id="edit-salary"
                    type="number"
                    step="0.01"
                    value={payrollData.salary}
                    onChange={(e) => setPayrollData({...payrollData, salary: e.target.value})}
                    placeholder="Enter monthly salary"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="edit-leave-credits">Leave Credits</Label>
                  <Input
                    id="edit-leave-credits"
                    type="number"
                    value={payrollData.leave_credits}
                    onChange={(e) => setPayrollData({...payrollData, leave_credits: e.target.value})}
                    placeholder="Enter leave credits"
                  />
                </div>
              </div>

              {/* Allowances */}
              <div>
                <Label className="text-base font-semibold">Allowances</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                  <div>
                    <Label htmlFor="edit-mf">MF Allowance (₱)</Label>
                    <Input
                      id="edit-mf"
                      type="number"
                      step="0.01"
                      value={payrollData.allowances.mf}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        allowances: {...payrollData.allowances, mf: e.target.value}
                      })}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-gas">Gas Allowance (₱)</Label>
                    <Input
                      id="edit-gas"
                      type="number"
                      step="0.01"
                      value={payrollData.allowances.gas_allowance}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        allowances: {...payrollData.allowances, gas_allowance: e.target.value}
                      })}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-load">Load Allowance (₱)</Label>
                    <Input
                      id="edit-load"
                      type="number"
                      step="0.01"
                      value={payrollData.allowances.load_allowance}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        allowances: {...payrollData.allowances, load_allowance: e.target.value}
                      })}
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <Label htmlFor="edit-housing">Housing Allowance (₱)</Label>
                    <Input
                      id="edit-housing"
                      type="number"
                      step="0.01"
                      value={payrollData.allowances.housing_allowance}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        allowances: {...payrollData.allowances, housing_allowance: e.target.value}
                      })}
                      placeholder="0.00"
                    />
                  </div>
                </div>
              </div>

              {/* Deductions */}
              <div>
                <Label className="text-base font-semibold">Government Deductions</Label>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
                  {/* SSS - Circular Button */}
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <input
                        type="checkbox"
                        id="edit-sss"
                        checked={payrollData.deductions.sss}
                        onChange={(e) => setPayrollData({
                          ...payrollData, 
                          deductions: {...payrollData.deductions, sss: e.target.checked}
                        })}
                        className="sr-only"
                      />
                      <label
                        htmlFor="edit-sss"
                        className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                          payrollData.deductions.sss 
                            ? 'border-blue-500 bg-blue-500' 
                            : 'border-gray-300 bg-white hover:border-blue-400'
                        }`}
                      >
                        {payrollData.deductions.sss && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </label>
                    </div>
                    <Label htmlFor="edit-sss" className="cursor-pointer">SSS</Label>
                  </div>
                  
                  {/* PhilHealth - Circular Button */}
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <input
                        type="checkbox"
                        id="edit-phic"
                        checked={payrollData.deductions.phic}
                        onChange={(e) => setPayrollData({
                          ...payrollData, 
                          deductions: {...payrollData.deductions, phic: e.target.checked}
                        })}
                        className="sr-only"
                      />
                      <label
                        htmlFor="edit-phic"
                        className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                          payrollData.deductions.phic 
                            ? 'border-green-500 bg-green-500' 
                            : 'border-gray-300 bg-white hover:border-green-400'
                        }`}
                      >
                        {payrollData.deductions.phic && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </label>
                    </div>
                    <Label htmlFor="edit-phic" className="cursor-pointer">PhilHealth</Label>
                  </div>
                  
                  {/* HDMF - Circular Button */}
                  <div className="flex items-center space-x-3">
                    <div className="relative">
                      <input
                        type="checkbox"
                        id="edit-hdmf"
                        checked={payrollData.deductions.hdmf}
                        onChange={(e) => setPayrollData({
                          ...payrollData, 
                          deductions: {...payrollData.deductions, hdmf: e.target.checked}
                        })}
                        className="sr-only"
                      />
                      <label
                        htmlFor="edit-hdmf"
                        className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                          payrollData.deductions.hdmf 
                            ? 'border-purple-500 bg-purple-500' 
                            : 'border-gray-300 bg-white hover:border-purple-400'
                        }`}
                      >
                        {payrollData.deductions.hdmf && (
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        )}
                      </label>
                    </div>
                    <Label htmlFor="edit-hdmf" className="cursor-pointer">HDMF (Pag-IBIG)</Label>
                  </div>
                </div>
              </div>

              {/* Tax and Minimum Wage Toggles */}
              <div className="flex items-center space-x-8 pt-6">
                {/* Tax Toggle */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="edit-tax-enabled"
                      checked={payrollData.tax_enabled}
                      disabled={payrollData.is_minimum_wage}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        tax_enabled: e.target.checked
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="edit-tax-enabled"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.is_minimum_wage 
                          ? 'border-gray-300 bg-gray-100 cursor-not-allowed' 
                          : payrollData.tax_enabled 
                            ? 'border-green-500 bg-green-500' 
                            : 'border-gray-300 bg-white hover:border-green-400'
                      }`}
                    >
                      {payrollData.tax_enabled && !payrollData.is_minimum_wage && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <Label 
                    htmlFor="edit-tax-enabled" 
                    className={payrollData.is_minimum_wage ? 'text-gray-400' : 'cursor-pointer'}
                  >
                    Tax Enabled
                  </Label>
                </div>

                {/* Minimum Wage Toggle */}
                <div className="flex items-center space-x-3">
                  <div className="relative">
                    <input
                      type="checkbox"
                      id="edit-minimum-wage"
                      checked={payrollData.is_minimum_wage}
                      onChange={(e) => setPayrollData({
                        ...payrollData, 
                        is_minimum_wage: e.target.checked,
                        tax_enabled: e.target.checked ? false : true
                      })}
                      className="sr-only"
                    />
                    <label
                      htmlFor="edit-minimum-wage"
                      className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                        payrollData.is_minimum_wage 
                          ? 'border-orange-500 bg-orange-500' 
                          : 'border-gray-300 bg-white hover:border-orange-400'
                      }`}
                    >
                      {payrollData.is_minimum_wage && (
                        <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                    </label>
                  </div>
                  <Label htmlFor="edit-minimum-wage" className="cursor-pointer">Minimum Wage</Label>
                </div>
              </div>

              {/* Form Actions */}
              <div className="flex justify-end space-x-2 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  onClick={() => {
                    setIsEditPayrollDialogOpen(false);
                    setEditingPayrollEmployee(null);
                  }}
                >
                  Cancel
                </Button>
                <Button type="submit" className="bg-indigo-600 hover:bg-indigo-700">
                  Update Employee
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* SSS Information Modal */}
      <Dialog open={showSSSInfoModal} onOpenChange={setShowSSSInfoModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-blue-700">
              SSS Deduction Brackets (2025)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <h3 className="font-semibold text-blue-800 mb-3">Monthly SSS Deduction (Employee Share):</h3>
              <p className="text-sm text-blue-700 mb-4">
                SSS deduction is based on salary brackets. Find your salary range below to see your monthly contribution.
              </p>
              
              {/* SSS Brackets Table */}
              <div className="bg-white rounded-lg border border-blue-200 overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-blue-100">
                    <tr>
                      <th className="px-4 py-3 text-left text-blue-800 font-semibold">Salary Range</th>
                      <th className="px-4 py-3 text-center text-blue-800 font-semibold">Employee Deduction</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100">
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">Below ₱5,250</td><td className="px-4 py-2 text-center font-medium">₱250</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱5,250 - ₱5,749.99</td><td className="px-4 py-2 text-center font-medium">₱275</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱5,750 - ₱6,249.99</td><td className="px-4 py-2 text-center font-medium">₱300</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱6,250 - ₱6,749.99</td><td className="px-4 py-2 text-center font-medium">₱325</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱6,750 - ₱7,249.99</td><td className="px-4 py-2 text-center font-medium">₱350</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱7,250 - ₱7,749.99</td><td className="px-4 py-2 text-center font-medium">₱375</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱7,750 - ₱8,249.99</td><td className="px-4 py-2 text-center font-medium">₱400</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱8,250 - ₱8,749.99</td><td className="px-4 py-2 text-center font-medium">₱425</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱8,750 - ₱9,249.99</td><td className="px-4 py-2 text-center font-medium">₱450</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱9,250 - ₱9,749.99</td><td className="px-4 py-2 text-center font-medium">₱475</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱9,750 - ₱10,249.99</td><td className="px-4 py-2 text-center font-medium">₱500</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱10,250 - ₱10,749.99</td><td className="px-4 py-2 text-center font-medium">₱525</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱10,750 - ₱11,249.99</td><td className="px-4 py-2 text-center font-medium">₱550</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱11,250 - ₱11,749.99</td><td className="px-4 py-2 text-center font-medium">₱575</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱11,750 - ₱12,249.99</td><td className="px-4 py-2 text-center font-medium">₱600</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱12,250 - ₱12,749.99</td><td className="px-4 py-2 text-center font-medium">₱625</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱12,750 - ₱13,249.99</td><td className="px-4 py-2 text-center font-medium">₱650</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱13,250 - ₱13,749.99</td><td className="px-4 py-2 text-center font-medium">₱675</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱13,750 - ₱14,249.99</td><td className="px-4 py-2 text-center font-medium">₱700</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱14,250 - ₱14,749.99</td><td className="px-4 py-2 text-center font-medium">₱725</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱14,750 - ₱15,249.99</td><td className="px-4 py-2 text-center font-medium">₱750</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱15,250 - ₱15,749.99</td><td className="px-4 py-2 text-center font-medium">₱775</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱15,750 - ₱16,249.99</td><td className="px-4 py-2 text-center font-medium">₱800</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱16,250 - ₱16,749.99</td><td className="px-4 py-2 text-center font-medium">₱825</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱16,750 - ₱17,249.99</td><td className="px-4 py-2 text-center font-medium">₱850</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱17,250 - ₱17,749.99</td><td className="px-4 py-2 text-center font-medium">₱875</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱17,750 - ₱18,249.99</td><td className="px-4 py-2 text-center font-medium">₱900</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱18,250 - ₱18,749.99</td><td className="px-4 py-2 text-center font-medium">₱925</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱18,750 - ₱19,249.99</td><td className="px-4 py-2 text-center font-medium">₱950</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱19,250 - ₱19,749.99</td><td className="px-4 py-2 text-center font-medium">₱975</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱19,750 - ₱20,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,000</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱20,250 - ₱20,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,025</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱20,750 - ₱21,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,050</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱21,250 - ₱21,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,075</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱21,750 - ₱22,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,100</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱22,250 - ₱22,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,125</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱22,750 - ₱23,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,150</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱23,250 - ₱23,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,175</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱23,750 - ₱24,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,200</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱24,250 - ₱24,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,225</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱24,750 - ₱25,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,250</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱25,250 - ₱25,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,275</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱25,750 - ₱26,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,300</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱26,250 - ₱26,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,325</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱26,750 - ₱27,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,350</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱27,250 - ₱27,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,375</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱27,750 - ₱28,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,400</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱28,250 - ₱28,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,425</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱28,750 - ₱29,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,450</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱29,250 - ₱29,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,475</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱29,750 - ₱30,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,500</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱30,250 - ₱30,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,525</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱30,750 - ₱31,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,550</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱31,250 - ₱31,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,575</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱31,750 - ₱32,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,600</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱32,250 - ₱32,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,625</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱32,750 - ₱33,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,650</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱33,250 - ₱33,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,675</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱33,750 - ₱34,249.99</td><td className="px-4 py-2 text-center font-medium">₱1,700</td></tr>
                    <tr className="hover:bg-blue-50"><td className="px-4 py-2">₱34,250 - ₱34,749.99</td><td className="px-4 py-2 text-center font-medium">₱1,725</td></tr>
                    <tr className="hover:bg-blue-50 bg-blue-200"><td className="px-4 py-2 font-semibold">₱34,750 and above</td><td className="px-4 py-2 text-center font-bold">₱1,750</td></tr>
                  </tbody>
                </table>
              </div>
              
              <p className="text-xs text-blue-600 mt-3 italic">
                * SSS deduction is applied monthly only when "SSS" is enabled
              </p>
              <p className="text-xs text-blue-600 mt-1 italic">
                * Deduction amount is based on gross salary (before other deductions)
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* PhilHealth Information Modal */}
      <Dialog open={showPhilHealthInfoModal} onOpenChange={setShowPhilHealthInfoModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-red-700">
              PhilHealth Deduction Formula
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-red-50 p-4 rounded-lg border border-red-200">
              <h3 className="font-semibold text-red-800 mb-3">Monthly PhilHealth Deduction:</h3>
              <div className="space-y-3">
                <div className="bg-white p-3 rounded border border-red-200">
                  <p className="text-lg font-medium text-red-800 mb-2">Formula:</p>
                  <p className="text-2xl font-bold text-red-900 text-center bg-red-100 p-3 rounded">
                    (Salary × 5%) ÷ 2
                  </p>
                </div>
                <div className="text-sm text-red-700">
                  <p className="mb-2"><strong>Explanation:</strong></p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>PhilHealth contribution is 5% of monthly salary</li>
                    <li>Employee pays half (50%) of the total contribution</li>
                    <li>Employer pays the other half (50%)</li>
                    <li>Therefore: Employee Deduction = (Salary × 5%) ÷ 2</li>
                  </ul>
                </div>
                <div className="bg-red-100 p-3 rounded border border-red-300">
                  <p className="text-sm text-red-800"><strong>Example:</strong></p>
                  <p className="text-sm text-red-700">If salary = ₱30,000:</p>
                  <p className="text-sm text-red-700">PhilHealth deduction = (₱30,000 × 5%) ÷ 2 = ₱750</p>
                </div>
              </div>
              <p className="text-xs text-red-600 mt-3 italic">
                * Deduction is applied monthly only when "PhilHealth" is enabled
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* HDMF (Pag-IBIG) Information Modal */}
      <Dialog open={showHDMFInfoModal} onOpenChange={setShowHDMFInfoModal}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-purple-700">
              HDMF (Pag-IBIG) Deduction Information
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
              <h3 className="font-semibold text-purple-800 mb-3">Monthly HDMF Deduction:</h3>
              <div className="space-y-3">
                <div className="bg-white p-3 rounded border border-purple-200">
                  <p className="text-lg font-medium text-purple-800 mb-2">Fixed Rate:</p>
                  <p className="text-4xl font-bold text-purple-900 text-center bg-purple-100 p-4 rounded">
                    ₱200
                  </p>
                </div>
                <div className="text-sm text-purple-700">
                  <p className="mb-2"><strong>HDMF (Home Development Mutual Fund) Details:</strong></p>
                  <ul className="list-disc pl-5 space-y-1">
                    <li>Also known as Pag-IBIG Fund</li>
                    <li>Fixed monthly contribution of ₱200 for employees</li>
                    <li>Employer also contributes ₱200 monthly</li>
                    <li>Used for housing loans, savings, and other benefits</li>
                  </ul>
                </div>
                <div className="bg-purple-100 p-3 rounded border border-purple-300">
                  <p className="text-sm text-purple-800"><strong>Note:</strong></p>
                  <p className="text-sm text-purple-700">This is a standard fixed rate regardless of salary amount</p>
                </div>
              </div>
              <p className="text-xs text-purple-600 mt-3 italic">
                * Deduction is applied monthly only when "HDMF (Pag-IBIG)" is enabled
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Tax Information Modal */}
      <Dialog open={showTaxInfoModal} onOpenChange={setShowTaxInfoModal}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-blue-700">
              BIR Withholding Tax Table (Effective January 1, 2023)
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Tax Rules Description */}
            <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
              <h3 className="font-semibold text-blue-800 mb-3">Monthly Tax Deduction Formula:</h3>
              <div className="space-y-2 text-sm text-blue-700">
                <div className="flex justify-between">
                  <span className="font-medium">₱20,833 and below:</span>
                  <span>0% tax</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">₱20,834 - ₱33,332:</span>
                  <span>(amount - ₱20,833) × 15%</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">₱33,333 - ₱66,666:</span>
                  <span>(amount - ₱33,333) × 20% + ₱1,875</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">₱66,667 - ₱166,666:</span>
                  <span>(amount - ₱66,667) × 25% + ₱8,541.80</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">₱166,667 - ₱666,666:</span>
                  <span>(amount - ₱166,667) × 30% + ₱33,541.80</span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">₱666,667 and above:</span>
                  <span>(amount - ₱666,667) × 35% + ₱183,541.80</span>
                </div>
              </div>
              <p className="text-xs text-blue-600 mt-3 italic">
                * Tax deduction is applied monthly only when "Tax Enabled" is activated
              </p>
            </div>
            
            {/* BIR Tax Table Image */}
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h4 className="font-semibold text-gray-800 mb-3">Official BIR Withholding Tax Table:</h4>
              <div className="flex justify-center">
                <img 
                  src="https://customer-assets.emergentagent.com/job_attendancesuite/artifacts/7cdveomq_BIR-Withholding-Tax-Table-effective-January-1-2023-2048x1054.png"
                  alt="BIR Withholding Tax Table"
                  className="max-w-full h-auto rounded-lg shadow-md"
                  style={{ maxHeight: '600px' }}
                />
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Payslip Modal */}
      <Dialog open={isPayslipModalOpen} onOpenChange={setIsPayslipModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-indigo-700">
              Employee Payslip
            </DialogTitle>
          </DialogHeader>
          
          {payrollAttendanceFilters.name && selectedPayslipEmployee ? (
            <div className="space-y-6">
              {/* Employee Details Header */}
              <div className="bg-indigo-50 p-6 rounded-lg border border-indigo-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h3 className="font-bold text-indigo-800 text-lg mb-2">Employee Information</h3>
                    <div className="space-y-1 text-sm">
                      <p><span className="font-medium text-indigo-700">Name:</span> {selectedPayslipEmployee.full_name}</p>
                      <p><span className="font-medium text-indigo-700">ID#:</span> {selectedPayslipEmployee.employee_id}</p>
                      <p><span className="font-medium text-indigo-700">Branch:</span> {selectedPayslipEmployee.branch}</p>
                      <p><span className="font-medium text-indigo-700">Period:</span> {payrollAttendanceFilters.start_date} to {payrollAttendanceFilters.end_date}</p>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-bold text-indigo-800 text-lg mb-2">Salary Package</h3>
                    <div className="space-y-1 text-sm">
                      <p><span className="font-medium text-indigo-700">Basic Salary:</span> ₱{calculatedPayslip.basicSalary.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                      <p><span className="font-medium text-indigo-700">Daily Rate:</span> ₱{calculatedPayslip.dailyRate.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                      <p><span className="font-medium text-indigo-700">Hourly Rate:</span> ₱{calculatedPayslip.hourlyRate.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Deduction Toggles */}
              <Card className="bg-gray-50 border-gray-200">
                <CardHeader>
                  <CardTitle className="text-gray-800">Deduction Settings</CardTitle>
                  <p className="text-sm text-gray-600">Enable or disable specific deductions for this payslip</p>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {/* SSS Toggle */}
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <input
                          type="checkbox"
                          id="payslip-sss"
                          checked={payslipDeductions.sss}
                          onChange={(e) => {
                            setPayslipDeductions({...payslipDeductions, sss: e.target.checked});
                            setTimeout(recalculateDeductions, 100);
                          }}
                          className="sr-only"
                        />
                        <label
                          htmlFor="payslip-sss"
                          className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                            payslipDeductions.sss 
                              ? 'border-blue-500 bg-blue-500' 
                              : 'border-gray-300 bg-white hover:border-blue-400'
                          }`}
                        >
                          {payslipDeductions.sss && (
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </label>
                      </div>
                      <Label htmlFor="payslip-sss" className="cursor-pointer text-sm">SSS</Label>
                    </div>

                    {/* PhilHealth Toggle */}
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <input
                          type="checkbox"
                          id="payslip-phic"
                          checked={payslipDeductions.phic}
                          onChange={(e) => {
                            setPayslipDeductions({...payslipDeductions, phic: e.target.checked});
                            setTimeout(recalculateDeductions, 100);
                          }}
                          className="sr-only"
                        />
                        <label
                          htmlFor="payslip-phic"
                          className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                            payslipDeductions.phic 
                              ? 'border-green-500 bg-green-500' 
                              : 'border-gray-300 bg-white hover:border-green-400'
                          }`}
                        >
                          {payslipDeductions.phic && (
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </label>
                      </div>
                      <Label htmlFor="payslip-phic" className="cursor-pointer text-sm">PhilHealth</Label>
                    </div>

                    {/* HDMF Toggle */}
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <input
                          type="checkbox"
                          id="payslip-hdmf"
                          checked={payslipDeductions.hdmf}
                          onChange={(e) => {
                            setPayslipDeductions({...payslipDeductions, hdmf: e.target.checked});
                            setTimeout(recalculateDeductions, 100);
                          }}
                          className="sr-only"
                        />
                        <label
                          htmlFor="payslip-hdmf"
                          className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                            payslipDeductions.hdmf 
                              ? 'border-purple-500 bg-purple-500' 
                              : 'border-gray-300 bg-white hover:border-purple-400'
                          }`}
                        >
                          {payslipDeductions.hdmf && (
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </label>
                      </div>
                      <Label htmlFor="payslip-hdmf" className="cursor-pointer text-sm">HDMF (Pag-IBIG)</Label>
                    </div>

                    {/* Tax Toggle */}
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        <input
                          type="checkbox"
                          id="payslip-tax"
                          checked={payslipDeductions.tax}
                          disabled={payrollEmployeeData?.is_minimum_wage}
                          onChange={(e) => {
                            setPayslipDeductions({...payslipDeductions, tax: e.target.checked});
                            setTimeout(recalculateDeductions, 100);
                          }}
                          className="sr-only"
                        />
                        <label
                          htmlFor="payslip-tax"
                          className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                            payrollEmployeeData?.is_minimum_wage 
                              ? 'border-gray-300 bg-gray-100 cursor-not-allowed' 
                              : payslipDeductions.tax 
                                ? 'border-orange-500 bg-orange-500' 
                                : 'border-gray-300 bg-white hover:border-orange-400'
                          }`}
                        >
                          {payslipDeductions.tax && !payrollEmployeeData?.is_minimum_wage && (
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          )}
                        </label>
                      </div>
                      <Label 
                        htmlFor="payslip-tax" 
                        className={`cursor-pointer text-sm ${payrollEmployeeData?.is_minimum_wage ? 'text-gray-400' : ''}`}
                      >
                        Tax {payrollEmployeeData?.is_minimum_wage && '(Minimum Wage)'}
                      </Label>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payslip Content */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Additional Income */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-green-700">Additional Income</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">MF Allowance</span>
                        <span className="font-medium text-green-600">₱{calculatedPayslip.allowances.mf.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">Gas Allowance</span>
                        <span className="font-medium text-green-600">₱{calculatedPayslip.allowances.gas_allowance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">Load Allowance</span>
                        <span className="font-medium text-green-600">₱{calculatedPayslip.allowances.load_allowance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">Housing Allowance</span>
                        <span className="font-medium text-green-600">₱{calculatedPayslip.allowances.housing_allowance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 font-bold text-green-700 border-t-2 border-green-200 mt-3">
                        <span>Total Additional Income</span>
                        <span>₱{Object.values(calculatedPayslip.allowances).reduce((sum, val) => sum + val, 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Deductions */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-red-700">Deductions</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {payslipDeductions.sss && (
                        <div className="flex justify-between items-center py-2 border-b border-gray-100">
                          <span className="text-gray-700">SSS Contribution</span>
                          <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.sss.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                        </div>
                      )}
                      {payslipDeductions.phic && (
                        <div className="flex justify-between items-center py-2 border-b border-gray-100">
                          <span className="text-gray-700">PhilHealth</span>
                          <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.phic.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                        </div>
                      )}
                      {payslipDeductions.hdmf && (
                        <div className="flex justify-between items-center py-2 border-b border-gray-100">
                          <span className="text-gray-700">HDMF (Pag-IBIG)</span>
                          <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.hdmf.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                        </div>
                      )}
                      {payslipDeductions.tax && (
                        <div className="flex justify-between items-center py-2 border-b border-gray-100">
                          <span className="text-gray-700">Withholding Tax</span>
                          <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.tax.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">Late Deduction</span>
                        <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.late.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b border-gray-100">
                        <span className="text-gray-700">Undertime Deduction</span>
                        <span className="font-medium text-red-600">₱{calculatedPayslip.deductions.undertime.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 font-bold text-red-700 border-t-2 border-red-200 mt-3">
                        <span>Total Deductions</span>
                        <span>₱{calculatedPayslip.totalDeductions.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Summary */}
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="flex justify-between items-center text-lg">
                      <span className="font-semibold text-blue-800">Gross Pay:</span>
                      <span className="font-bold text-blue-900">₱{calculatedPayslip.grossPay.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <div className="flex justify-between items-center text-lg">
                      <span className="font-semibold text-blue-800">Total Deductions:</span>
                      <span className="font-bold text-red-700">₱{calculatedPayslip.totalDeductions.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <hr className="border-blue-300" />
                    <div className="flex justify-between items-center text-xl">
                      <span className="font-bold text-blue-800">Net Pay:</span>
                      <span className="font-bold text-green-700">₱{calculatedPayslip.netPay.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-2 pt-4">
                <Button 
                  variant="outline"
                  onClick={() => window.print()}
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Print
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => {
                    // PDF download functionality would go here
                    toast.success('PDF download functionality not implemented yet');
                  }}
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
                <Button 
                  onClick={() => setIsPayslipModalOpen(false)}
                  className="bg-indigo-600 hover:bg-indigo-700"
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <FileText className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Employee Selected</h3>
              <p className="text-gray-500">Please enter an employee name or ID in the filters to generate a payslip.</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* New Employee Modal */}
      <Dialog open={isNewEmployeeModalOpen} onOpenChange={setIsNewEmployeeModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-indigo-700">
              Register New Employee
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Employee Search */}
            <Card className="glass shadow-lg border-0">
              <CardHeader>
                <CardTitle>Search HRIS Employee</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label>Search Employee</Label>
                  <Input
                    placeholder="Search by name or employee ID..."
                    value={searchEmployeeQuery}
                    onChange={(e) => setSearchEmployeeQuery(e.target.value)}
                  />
                </div>
                
                {searchEmployeeQuery && (
                  <div className="space-y-2">
                    <Label>Search Results</Label>
                    <div className="max-h-40 overflow-y-auto border rounded-lg">
                      {filteredHRISEmployees
                        .filter(emp => !payrollEmployees.some(pe => pe.employee_id === emp.id))
                        .map(employee => (
                          <div
                            key={employee.id}
                            onClick={() => setSelectedHRISEmployee(employee)}
                            className={`p-3 cursor-pointer hover:bg-gray-50 border-b ${
                              selectedHRISEmployee?.id === employee.id ? 'bg-indigo-50' : ''
                            }`}
                          >
                            <div className="font-medium">{employee.full_name}</div>
                            <div className="text-sm text-gray-500">
                              ID: {employee.employee_id} | {employee.email} | {employee.branch}
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Selected Employee Details */}
            {selectedHRISEmployee && (
              <Card className="glass shadow-lg border-0 bg-indigo-50 border-indigo-200">
                <CardHeader>
                  <CardTitle className="text-indigo-800">Selected Employee</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-indigo-700">Name:</span> {selectedHRISEmployee.full_name}
                    </div>
                    <div>
                      <span className="font-medium text-indigo-700">ID:</span> {selectedHRISEmployee.employee_id}
                    </div>
                    <div>
                      <span className="font-medium text-indigo-700">Email:</span> {selectedHRISEmployee.email}
                    </div>
                    <div>
                      <span className="font-medium text-indigo-700">Branch:</span> {selectedHRISEmployee.branch}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Payroll Information Form */}
            {selectedHRISEmployee && (
              <Card className="glass shadow-lg border-0">
                <CardHeader>
                  <CardTitle>Payroll Information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Salary Package */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-4">
                      <div>
                        <Label>Salary Package</Label>
                        <Input
                          type="number"
                          placeholder="Enter salary amount"
                          value={payrollData.salary}
                          onChange={(e) => {
                            setPayrollData({...payrollData, salary: e.target.value});
                            // Reset daily rate calculation when salary changes
                            setDailyRateFormula(null);
                            setCalculatedDailyRate(0);
                          }}
                        />
                      </div>
                    </div>
                    
                    {/* Daily Rate Calculation and Controls */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                      {/* Minimum Wage Toggle */}
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="minimum-wage"
                            checked={payrollData.is_minimum_wage}
                            onChange={(e) => setPayrollData({
                              ...payrollData, 
                              is_minimum_wage: e.target.checked,
                              tax_enabled: e.target.checked ? false : true
                            })}
                            className="sr-only"
                          />
                          <label
                            htmlFor="minimum-wage"
                            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                              payrollData.is_minimum_wage 
                                ? 'border-orange-500 bg-orange-500' 
                                : 'border-gray-300 bg-white hover:border-orange-400'
                            }`}
                          >
                            {payrollData.is_minimum_wage && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </label>
                        </div>
                        <Label htmlFor="minimum-wage" className="cursor-pointer">Minimum Wage</Label>
                      </div>

                      {/* Daily Rate Formula Buttons */}
                      <div className="flex items-center space-x-4">
                        <Label className="text-sm text-gray-600">Daily Rate Formula:</Label>
                        
                        {/* 313 Formula Button */}
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => calculateDailyRate('313')}
                            className={`flex items-center justify-center w-8 h-8 rounded-full border-2 cursor-pointer transition-all duration-200 text-sm font-semibold ${
                              dailyRateFormula === '313'
                                ? 'border-blue-500 bg-blue-500 text-white' 
                                : 'border-gray-300 bg-white text-gray-700 hover:border-blue-400 hover:bg-blue-50'
                            }`}
                            title="Calculate daily rate using 313 formula: (salary × 12) ÷ 313"
                          >
                            313
                          </button>
                        </div>
                        
                        {/* 261 Formula Button */}
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => calculateDailyRate('261')}
                            className={`flex items-center justify-center w-8 h-8 rounded-full border-2 cursor-pointer transition-all duration-200 text-sm font-semibold ${
                              dailyRateFormula === '261'
                                ? 'border-green-500 bg-green-500 text-white' 
                                : 'border-gray-300 bg-white text-gray-700 hover:border-green-400 hover:bg-green-50'
                            }`}
                            title="Calculate daily rate using 261 formula: (salary × 12) ÷ 261"
                          >
                            261
                          </button>
                        </div>
                      </div>

                      {/* Daily Rate Display */}
                      <div className="flex items-center space-x-2">
                        <Label className="text-sm text-gray-600">Daily Rate:</Label>
                        <div className={`px-3 py-1 rounded-lg border text-sm font-medium ${
                          calculatedDailyRate > 0 
                            ? 'bg-indigo-50 border-indigo-200 text-indigo-700' 
                            : 'bg-gray-50 border-gray-200 text-gray-500'
                        }`}>
                          {calculatedDailyRate > 0 ? `₱${calculatedDailyRate.toFixed(2)}` : 'Not calculated'}
                          {dailyRateFormula && (
                            <span className="ml-1 text-xs">({dailyRateFormula})</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Leave Credits */}
                  <div>
                    <Label>Leave Credits</Label>
                    <Input
                      type="number"
                      placeholder="Enter leave credits"
                      value={payrollData.leave_credits}
                      onChange={(e) => setPayrollData({...payrollData, leave_credits: e.target.value})}
                    />
                  </div>

                  {/* Allowances */}
                  <div>
                    <Label className="text-base font-semibold">Allowances</Label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
                      <div>
                        <Label>MF Allowance</Label>
                        <Input
                          type="number"
                          placeholder="0.00"
                          value={payrollData.allowances.mf}
                          onChange={(e) => setPayrollData({
                            ...payrollData, 
                            allowances: {...payrollData.allowances, mf: e.target.value}
                          })}
                        />
                      </div>
                      <div>
                        <Label>Gas Allowance</Label>
                        <Input
                          type="number"
                          placeholder="0.00"
                          value={payrollData.allowances.gas_allowance}
                          onChange={(e) => setPayrollData({
                            ...payrollData, 
                            allowances: {...payrollData.allowances, gas_allowance: e.target.value}
                          })}
                        />
                      </div>
                      <div>
                        <Label>Load Allowance</Label>
                        <Input
                          type="number"
                          placeholder="0.00"
                          value={payrollData.allowances.load_allowance}
                          onChange={(e) => setPayrollData({
                            ...payrollData, 
                            allowances: {...payrollData.allowances, load_allowance: e.target.value}
                          })}
                        />
                      </div>
                      <div>
                        <Label>Housing Allowance</Label>
                        <Input
                          type="number"
                          placeholder="0.00"
                          value={payrollData.allowances.housing_allowance}
                          onChange={(e) => setPayrollData({
                            ...payrollData, 
                            allowances: {...payrollData.allowances, housing_allowance: e.target.value}
                          })}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Government Deductions */}
                  <div>
                    <Label className="text-base font-semibold">Government Deductions</Label>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
                      {/* Tax - Circular Button */}
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="tax-enabled"
                            checked={payrollData.tax_enabled && !payrollData.is_minimum_wage}
                            disabled={payrollData.is_minimum_wage}
                            onChange={(e) => setPayrollData({
                              ...payrollData, 
                              tax_enabled: e.target.checked
                            })}
                            className="sr-only"
                          />
                          <label
                            htmlFor="tax-enabled"
                            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                              payrollData.is_minimum_wage 
                                ? 'border-gray-300 bg-gray-100 cursor-not-allowed' 
                                : payrollData.tax_enabled 
                                  ? 'border-green-500 bg-green-500' 
                                  : 'border-gray-300 bg-white hover:border-green-400'
                            }`}
                          >
                            {payrollData.tax_enabled && !payrollData.is_minimum_wage && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </label>
                        </div>
                        <Label 
                          htmlFor="tax-enabled" 
                          className={`cursor-pointer ${payrollData.is_minimum_wage ? 'text-gray-400' : ''}`}
                        >
                          Tax {payrollData.is_minimum_wage && '(Auto-disabled)'}
                        </Label>
                      </div>
                      
                      {/* SSS - Circular Button */}
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="sss"
                            checked={payrollData.deductions.sss}
                            onChange={(e) => setPayrollData({
                              ...payrollData, 
                              deductions: {...payrollData.deductions, sss: e.target.checked}
                            })}
                            className="sr-only"
                          />
                          <label
                            htmlFor="sss"
                            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                              payrollData.deductions.sss 
                                ? 'border-blue-500 bg-blue-500' 
                                : 'border-gray-300 bg-white hover:border-blue-400'
                            }`}
                          >
                            {payrollData.deductions.sss && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </label>
                        </div>
                        <Label htmlFor="sss" className="cursor-pointer">SSS</Label>
                      </div>
                      
                      {/* PhilHealth - Circular Button */}
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="phic"
                            checked={payrollData.deductions.phic}
                            onChange={(e) => setPayrollData({
                              ...payrollData, 
                              deductions: {...payrollData.deductions, phic: e.target.checked}
                            })}
                            className="sr-only"
                          />
                          <label
                            htmlFor="phic"
                            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                              payrollData.deductions.phic 
                                ? 'border-green-500 bg-green-500' 
                                : 'border-gray-300 bg-white hover:border-green-400'
                            }`}
                          >
                            {payrollData.deductions.phic && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </label>
                        </div>
                        <Label htmlFor="phic" className="cursor-pointer">PhilHealth</Label>
                      </div>
                      
                      {/* HDMF - Circular Button */}  
                      <div className="flex items-center space-x-3">
                        <div className="relative">
                          <input
                            type="checkbox"
                            id="hdmf"
                            checked={payrollData.deductions.hdmf}
                            onChange={(e) => setPayrollData({
                              ...payrollData, 
                              deductions: {...payrollData.deductions, hdmf: e.target.checked}
                            })}
                            className="sr-only"
                          />
                          <label
                            htmlFor="hdmf"
                            className={`flex items-center justify-center w-6 h-6 rounded-full border-2 cursor-pointer transition-all duration-200 ${
                              payrollData.deductions.hdmf 
                                ? 'border-purple-500 bg-purple-500' 
                                : 'border-gray-300 bg-white hover:border-purple-400'
                            }`}
                          >
                            {payrollData.deductions.hdmf && (
                              <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </label>
                        </div>
                        <Label htmlFor="hdmf" className="cursor-pointer">HDMF (Pag-IBIG)</Label>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Action Buttons */}
            <div className="flex justify-end space-x-2 pt-4">
              <Button 
                variant="outline"
                onClick={() => {
                  setIsNewEmployeeModalOpen(false);
                  setSelectedHRISEmployee(null);
                  setSearchEmployeeQuery('');
                  setDailyRateFormula(null);
                  setCalculatedDailyRate(0);
                  setPayrollData({
                    employee_id: '',
                    salary: '',
                    is_minimum_wage: false,
                    tax_enabled: true,
                    leave_credits: '',
                    allowances: { mf: '', gas_allowance: '', load_allowance: '', housing_allowance: '' },
                    deductions: { sss: false, phic: false, hdmf: false }
                  });
                }}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleCreatePayrollEmployee}
                disabled={!selectedHRISEmployee || !payrollData.salary}
                className="bg-indigo-600 hover:bg-indigo-700"
              >
                Register Employee
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminDashboard;