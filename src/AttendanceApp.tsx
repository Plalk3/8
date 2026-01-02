
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  ArrowRight, 
  ChevronLeft, 
  ChevronRight, 
  Search,
  Plus,
  Trash2,
  Edit,
  X,
  LayoutGrid,
  Phone,
  Briefcase,
  Camera,
  User,
  Settings,
  MoreVertical,
  FileSpreadsheet,
  UploadCloud,
  AlertTriangle,
  Printer,
  CheckCircle2,
  Eraser,
  Coffee,
  CheckSquare,
  UserCircle,
  Undo2,
  Redo2,
  Archive,
  UserCheck,
  UserMinus,
  Clock,
  Save
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { ATTENDANCE_EMPLOYEES, STATUS_OPTIONS, Employee, HOLIDAYS_2026 } from '../attendanceData';
import Toaster, { ToastMessage } from '../components/Toaster';
import LeaveRequestForm from '../components/LeaveRequestForm';

interface AttendanceAppProps {
  onBack: () => void;
}

interface PenaltyRecord {
  id: string;
  date: string;
  reason: string;
  amount: string; 
}

interface Holiday {
  date: string;
  name: string;
}

interface BulkLeaveItem {
  employee: Employee;
  date: Date;
}

// Helper Component for Quick Date Entry (DD/MM or DD/MM/YYYY)
const DateInput = ({ value, onChange, placeholder, className }: { value: string, onChange: (val: string) => void, placeholder?: string, className?: string }) => {
    const [display, setDisplay] = useState('');
    
    useEffect(() => {
        if(value) {
            const d = new Date(value);
            if(!isNaN(d.getTime())) {
                // Display full date DD/MM/YYYY
                setDisplay(`${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`);
            }
        } else {
            setDisplay('');
        }
    }, [value]);

    const handleBlur = () => {
        if(!display.trim()) { onChange(''); return; }
        // Extract numbers (handles 5/6, 5-6, 5 6, 5/6/1990 etc.)
        const parts = display.match(/(\d+)/g);
        if(parts && parts.length >= 2) {
             const d = parseInt(parts[0]);
             const m = parseInt(parts[1]);
             let y = 2026; // Default to 2026 if no year provided
             
             if (parts.length >= 3) {
                 const yPart = parseInt(parts[2]);
                 // Handle 2-digit years (e.g., 90 -> 1990, 10 -> 2010)
                 y = yPart < 100 ? (yPart > 40 ? 1900 + yPart : 2000 + yPart) : yPart;
             }

             if(d > 0 && d <= 31 && m > 0 && m <= 12 && y > 1900 && y < 2100) {
                 const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                 onChange(iso);
                 setDisplay(`${d}/${m}/${y}`);
             } else {
                 // Revert if invalid
                 if(value) {
                     const old = new Date(value);
                     setDisplay(`${old.getDate()}/${old.getMonth()+1}/${old.getFullYear()}`);
                 } else {
                     setDisplay('');
                 }
             }
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    };

    return (
        <input 
            type="text" 
            dir="ltr" 
            placeholder={placeholder || "يوم/شهر/سنة"} 
            value={display} 
            onChange={e => setDisplay(e.target.value)} 
            onBlur={handleBlur} 
            onKeyDown={handleKeyDown}
            className={className} 
        />
    );
}

const AttendanceApp: React.FC<AttendanceAppProps> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<'ATTENDANCE' | 'SHIFTS' | 'EMPLOYEES' | 'HOLIDAYS' | 'PENALTIES'>('ATTENDANCE');
  const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 1));
  
  // Data States with Lazy Initialization to check LocalStorage immediately
  const [attendanceData, setAttendanceData] = useState<Record<string, Record<string, string>>>(() => {
      const saved = localStorage.getItem('tamam_v3_data');
      return saved ? JSON.parse(saved) : {};
  });

  const [shiftData, setShiftData] = useState<Record<string, Record<string, string>>>(() => {
      const saved = localStorage.getItem('tamam_v3_shifts');
      return saved ? JSON.parse(saved) : {};
  });

  const [employees, setEmployees] = useState<Employee[]>(() => {
      const saved = localStorage.getItem('tamam_v3_employees');
      if (saved) {
          try {
              const parsed = JSON.parse(saved);
              if (Array.isArray(parsed) && parsed.length > 0) return parsed;
          } catch(e) {}
      }
      return ATTENDANCE_EMPLOYEES;
  });

  const [penaltiesData, setPenaltiesData] = useState<Record<string, PenaltyRecord[]>>(() => {
      const saved = localStorage.getItem('tamam_v3_penalties');
      return saved ? JSON.parse(saved) : {};
  });

  const [holidays, setHolidays] = useState<Holiday[]>(() => {
      const saved = localStorage.getItem('tamam_v3_holidays');
      return saved ? JSON.parse(saved) : HOLIDAYS_2026;
  });
  
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);

  // History State for Undo/Redo
  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);

  // Leave Modal State
  const [leaveModalData, setLeaveModalData] = useState<{emp: Employee, date: Date, bulkList?: BulkLeaveItem[]} | null>(null);

  // Print Month Modal State
  const [isPrintMonthModalOpen, setIsPrintMonthModalOpen] = useState(false);
  const [selectedPrintDates, setSelectedPrintDates] = useState<string[]>([]);

  // Penalty Form State
  const [pDate, setPDate] = useState('');
  const [pReason, setPReason] = useState('');
  const [pAmount, setPAmount] = useState('');
  const [pEmpId, setPEmpId] = useState('');

  // Employee Modal & View State
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [employeeStatusFilter, setEmployeeStatusFilter] = useState<'Active' | 'Archived'>('Active');
  
  const [showSummary, setShowSummary] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'ADD' | 'EDIT'>('ADD');
  const [form, setForm] = useState<Partial<Employee>>({});
  
  // Navigation & Editing State
  const [editingCell, setEditingCell] = useState<{ empId: string, dateKey: string } | null>(null);
  const [focusedCell, setFocusedCell] = useState<{ empId: string, dateKey: string } | null>(null);
  
  // Header Menu State for Bulk Actions
  const [activeHeaderMenu, setActiveHeaderMenu] = useState<string | null>(null);

  // Toast State
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    localStorage.setItem('tamam_v3_data', JSON.stringify(attendanceData));
    localStorage.setItem('tamam_v3_shifts', JSON.stringify(shiftData)); 
    localStorage.setItem('tamam_v3_employees', JSON.stringify(employees));
    localStorage.setItem('tamam_v3_penalties', JSON.stringify(penaltiesData));
    localStorage.setItem('tamam_v3_holidays', JSON.stringify(holidays));
  }, [attendanceData, shiftData, employees, penaltiesData, holidays]);

  const showToast = (type: 'success' | 'error' | 'info', message: string) => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, type, message }]);
  };
  const dismissToast = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));

  // --- UNDO / REDO FUNCTIONALITY ---
  const saveHistory = () => {
    const snapshot = JSON.stringify({ attendanceData, shiftData, employees, penaltiesData, holidays });
    setHistory(prev => [...prev.slice(-19), snapshot]); 
    setFuture([]); 
  };

  const handleUndo = () => {
      if (history.length === 0) return;
      const currentSnapshot = JSON.stringify({ attendanceData, shiftData, employees, penaltiesData, holidays });
      const lastState = history[history.length - 1];
      const parsed = JSON.parse(lastState);
      setFuture(prev => [currentSnapshot, ...prev]); 
      setAttendanceData(parsed.attendanceData);
      setShiftData(parsed.shiftData);
      setEmployees(parsed.employees);
      setPenaltiesData(parsed.penaltiesData);
      setHolidays(parsed.holidays);
      setHistory(prev => prev.slice(0, -1));
      showToast('info', 'تم التراجع عن آخر خطوة');
  };

  const handleRedo = () => {
      if (future.length === 0) return;
      const currentSnapshot = JSON.stringify({ attendanceData, shiftData, employees, penaltiesData, holidays });
      const nextState = future[0];
      const parsed = JSON.parse(nextState);
      setHistory(prev => [...prev, currentSnapshot]); 
      setAttendanceData(parsed.attendanceData);
      setShiftData(parsed.shiftData);
      setEmployees(parsed.employees);
      setPenaltiesData(parsed.penaltiesData);
      setHolidays(parsed.holidays);
      setFuture(prev => prev.slice(1));
      showToast('info', 'تم إعادة الخطوة');
  };

  // Helper: Normalize Status
  const getNormalizedStatus = (val: any): string => {
    if (!val || typeof val !== 'string') return 'empty';
    const exact = STATUS_OPTIONS.find(o => o.value === val);
    if (exact) return exact.value;
    if (val.includes('بدل عيد')) return 'holiday_allowance';
    if (val.includes('منتظم')) return 'work';
    if (val.includes('مامورية') || val.includes('مأمورية')) return 'mission_aswan1';
    if (val.includes('بدل راحة')) return 'rest_allowance';
    if (val.includes('بدل تطبيق')) return 'shift_allowance';
    if (val.includes('راحة')) return 'rest';
    if (val.includes('سنوي')) return 'annual';
    if (val.includes('مرضي')) return 'sick';
    if (val.includes('اصابة') || val.includes('إصابة')) return 'injury';
    if (val.includes('غياب')) return 'absent';
    const byLabel = STATUS_OPTIONS.find(o => o.label === val);
    if (byLabel) return byLabel.value;
    return val;
  };

  const daysInMonth = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: lastDay }, (_, i) => {
      const date = new Date(year, month, i + 1);
      const dateKey = `${year}-${(month + 1).toString().padStart(2, '0')}-${(i + 1).toString().padStart(2, '0')}`;
      const holiday = holidays.find(h => h.date === dateKey);
      return {
        date,
        dayName: new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(date),
        dayNumber: i + 1,
        dateKey,
        isFriday: date.getDay() === 5,
        holidayName: holiday ? holiday.name : null,
        isHoliday: !!holiday
      };
    });
  }, [currentDate, holidays]);

  const filteredEmployees = useMemo(() => {
    return employees.filter(emp => {
      const name = emp.name || '';
      const code = emp.code || '';
      const matchesSearch = name.includes(searchQuery) || code.includes(searchQuery);
      
      let matchesCategory = true;
      if (categoryFilter === 'ALL') matchesCategory = true;
      else if (categoryFilter === 'MANAGERS') matchesCategory = emp.jobTitle.includes('مدير') || emp.jobTitle.includes('مشرف');
      else matchesCategory = emp.category === categoryFilter;
      
      const status = emp.status || 'Active';
      const isArchived = status === 'Quit' || status === 'Retired';
      
      if (employeeStatusFilter === 'Active' && isArchived) return false;
      if (employeeStatusFilter === 'Archived' && !isArchived) return false;

      return matchesSearch && matchesCategory;
    });
  }, [employees, searchQuery, categoryFilter, employeeStatusFilter]);

  const getStatus = (empId: string, dateKey: string): string => {
    const savedValue = attendanceData[empId]?.[dateKey];
    if (savedValue) return savedValue;
    return 'empty';
  };

  const getStatusLabel = (status: string) => {
    if (status === 'empty') return '';
    return STATUS_OPTIONS.find(o => o.value === status)?.label || status;
  };

  const getStatusClass = (status: string) => {
    const norm = getNormalizedStatus(status);
    return STATUS_OPTIONS.find(o => o.value === norm)?.colorClass || 'bg-slate-100 text-slate-800 border-slate-300 font-medium';
  };

  const saveStatus = (empId: string, dateKey: string, value: string) => {
    saveHistory();
    const exactOption = STATUS_OPTIONS.find(o => o.value === value);
    if (exactOption) {
        setAttendanceData(prev => ({
          ...prev,
          [empId]: { ...(prev[empId] || {}), [dateKey]: value }
        }));
    } else {
        const mappedOption = STATUS_OPTIONS.find(o => o.label === value);
        const finalValue = mappedOption ? mappedOption.value : (value === '' ? 'empty' : value);
        setAttendanceData(prev => ({
          ...prev,
          [empId]: { ...(prev[empId] || {}), [dateKey]: finalValue }
        }));
    }
    setEditingCell(null);
  };

  // --- GRID NAVIGATION & INTERACTION ---
  
  // Auto-scroll to focused cell
  useEffect(() => {
      if (focusedCell) {
          const element = document.getElementById(`cell-${focusedCell.empId}-${focusedCell.dateKey}`);
          if (element) {
              element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
          }
      }
  }, [focusedCell]);

  const handleGridKeyDown = (e: React.KeyboardEvent) => {
      if (editingCell) return; // Allow input default behavior if editing

      if (!focusedCell) {
          // If nothing focused, focus top-left on arrow key
          if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
              if (filteredEmployees.length > 0 && daysInMonth.length > 0) {
                  setFocusedCell({ empId: filteredEmployees[0].id, dateKey: daysInMonth[0].dateKey });
              }
          }
          return;
      }

      const currentRowIdx = filteredEmployees.findIndex(emp => emp.id === focusedCell.empId);
      const currentColIdx = daysInMonth.findIndex(d => d.dateKey === focusedCell.dateKey);

      if (currentRowIdx === -1 || currentColIdx === -1) return;

      let nextRowIdx = currentRowIdx;
      let nextColIdx = currentColIdx;

      switch (e.key) {
          case 'ArrowUp':
              nextRowIdx = Math.max(0, currentRowIdx - 1);
              e.preventDefault();
              break;
          case 'ArrowDown':
              nextRowIdx = Math.min(filteredEmployees.length - 1, currentRowIdx + 1);
              e.preventDefault();
              break;
          case 'ArrowLeft': // RTL: Moves physically left (next column in array)
              nextColIdx = Math.min(daysInMonth.length - 1, currentColIdx + 1);
              e.preventDefault();
              break;
          case 'ArrowRight': // RTL: Moves physically right (previous column in array)
              nextColIdx = Math.max(0, currentColIdx - 1);
              e.preventDefault();
              break;
          case 'Enter':
              e.preventDefault();
              setEditingCell(focusedCell);
              return;
      }

      if (nextRowIdx !== currentRowIdx || nextColIdx !== currentColIdx) {
          setFocusedCell({ 
              empId: filteredEmployees[nextRowIdx].id, 
              dateKey: daysInMonth[nextColIdx].dateKey 
          });
      }
  };

  const handleCellClick = (empId: string, dateKey: string, e: React.MouseEvent) => {
      if (e.ctrlKey || e.metaKey) {
          const emp = filteredEmployees.find(e => e.id === empId);
          const d = daysInMonth.find(d => d.dateKey === dateKey);
          if (emp && d) {
              setLeaveModalData({ emp, date: d.date });
          }
          return;
      }

      if (focusedCell?.empId === empId && focusedCell?.dateKey === dateKey) {
          // Double click or second click -> Edit
          setEditingCell({ empId, dateKey });
      } else {
          // First click -> Focus
          setFocusedCell({ empId, dateKey });
          setEditingCell(null);
      }
  };

  const handleBulkAction = (dateKey: string, action: 'FILL_WORK' | 'FILL_REST' | 'CLEAR') => {
      saveHistory();
      setAttendanceData(prev => {
          const newData = { ...prev };
          filteredEmployees.forEach(emp => {
              if (!newData[emp.id]) newData[emp.id] = {};
              if (action === 'FILL_WORK') {
                  if (!newData[emp.id][dateKey] || newData[emp.id][dateKey] === 'empty') newData[emp.id][dateKey] = 'work';
              } else if (action === 'FILL_REST') {
                   if (!newData[emp.id][dateKey] || newData[emp.id][dateKey] === 'empty') newData[emp.id][dateKey] = 'rest';
              } else if (action === 'CLEAR') {
                  delete newData[emp.id][dateKey];
              }
          });
          return newData;
      });
      setActiveHeaderMenu(null);
      showToast('success', action === 'CLEAR' ? 'تم مسح اليوم' : 'تم ملء اليوم بنجاح');
  };

  const handleBulkPrintLeaves = (dateKey: string) => {
      const bulkList: BulkLeaveItem[] = [];
      const dateObj = new Date(dateKey);
      filteredEmployees.forEach(emp => {
          const rawStatus = attendanceData[emp.id]?.[dateKey];
          const normStatus = getNormalizedStatus(rawStatus);
          if (normStatus === 'annual' || normStatus === 'holiday_allowance') {
              bulkList.push({ employee: emp, date: dateObj });
          }
      });
      if (bulkList.length === 0) {
          showToast('info', 'لا يوجد موظفين مسجلين (سنوي) أو (بدل عيد) في هذا اليوم');
          setActiveHeaderMenu(null);
          return;
      }
      setLeaveModalData({ emp: bulkList[0].employee, date: dateObj, bulkList: bulkList });
      setActiveHeaderMenu(null);
      showToast('success', `تم تحضير ${bulkList.length} نموذج للطباعة`);
  };

  const printableDates = useMemo(() => {
      const dates: { dateKey: string, date: Date, label: string, count: number, type: 'annual' | 'holiday' | 'mixed' }[] = [];
      daysInMonth.forEach(d => {
          let annualCount = 0;
          let holidayCount = 0;
          filteredEmployees.forEach(emp => {
               const status = getNormalizedStatus(attendanceData[emp.id]?.[d.dateKey]);
               if (status === 'annual') annualCount++;
               if (status === 'holiday_allowance') holidayCount++;
          });
          const total = annualCount + holidayCount;
          if (total > 0) {
              let type: 'annual' | 'holiday' | 'mixed' = 'mixed';
              if (annualCount > 0 && holidayCount === 0) type = 'annual';
              if (holidayCount > 0 && annualCount === 0) type = 'holiday';
              dates.push({ dateKey: d.dateKey, date: d.date, label: `${d.dayName} ${d.dayNumber}`, count: total, type });
          }
      });
      return dates;
  }, [daysInMonth, attendanceData, filteredEmployees]);

  const handleOpenPrintMonthModal = () => {
      setSelectedPrintDates(printableDates.map(d => d.dateKey));
      setIsPrintMonthModalOpen(true);
  };

  const handleConfirmPrintMonth = () => {
      const bulkList: BulkLeaveItem[] = [];
      const sortedSelectedDates = [...selectedPrintDates].sort();
      sortedSelectedDates.forEach(dateKey => {
          const dateObj = new Date(dateKey);
          filteredEmployees.forEach(emp => {
               const status = getNormalizedStatus(attendanceData[emp.id]?.[dateKey]);
               if (status === 'annual' || status === 'holiday_allowance') {
                   bulkList.push({ employee: emp, date: dateObj });
               }
          });
      });
      if (bulkList.length === 0) {
          showToast('error', 'لا يوجد بيانات للطباعة في التواريخ المحددة');
          return;
      }
      setLeaveModalData({ emp: bulkList[0].employee, date: bulkList[0].date, bulkList: bulkList });
      setIsPrintMonthModalOpen(false);
      showToast('success', `جارٍ تحضير طباعة ${bulkList.length} نموذج...`);
  };

  const togglePrintDate = (dateKey: string) => {
      setSelectedPrintDates(prev => prev.includes(dateKey) ? prev.filter(d => d !== dateKey) : [...prev, dateKey]);
  };

  useEffect(() => {
      const handleClickOutside = () => setActiveHeaderMenu(null);
      if (activeHeaderMenu) window.addEventListener('click', handleClickOutside);
      return () => window.removeEventListener('click', handleClickOutside);
  }, [activeHeaderMenu]);

  const toggleShift = (empId: string, dateKey: string) => {
      saveHistory();
      setShiftData(prev => {
          const empShifts = prev[empId] || {};
          const current = empShifts[dateKey];
          if (current === 'work_shift') {
              const { [dateKey]: _, ...rest } = empShifts;
              return { ...prev, [empId]: rest };
          } else {
              return { ...prev, [empId]: { ...empShifts, [dateKey]: 'work_shift' } };
          }
      });
  };

  const isShiftWorked = (empId: string, dateKey: string) => {
      return shiftData[empId]?.[dateKey] === 'work_shift';
  };

  const calculateAge = (dateStr?: string) => {
    if (!dateStr) return 0;
    const birth = new Date(dateStr);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
    return age;
  };

  const calculateServiceYears = (hireDateStr?: string) => {
      if (!hireDateStr) return 0;
      const hire = new Date(hireDateStr);
      const today = new Date();
      let years = today.getFullYear() - hire.getFullYear();
      if (today.getMonth() < hire.getMonth() || (today.getMonth() === hire.getMonth() && today.getDate() < hire.getDate())) years--;
      return years;
  };

  const calculateRetirementRemaining = (birthDateStr?: string) => {
    if (!birthDateStr) return '-';
    const birth = new Date(birthDateStr);
    const retirementAge = 60;
    const retirementDate = new Date(birth.getFullYear() + retirementAge, birth.getMonth(), birth.getDate());
    const today = new Date();
    
    if (today >= retirementDate) return 'تم التقاعد';

    let years = retirementDate.getFullYear() - today.getFullYear();
    let months = retirementDate.getMonth() - today.getMonth();
    let days = retirementDate.getDate() - today.getDate();

    if (days < 0) {
        months--;
        const prevMonthDate = new Date(today.getFullYear(), today.getMonth(), 0);
        days += prevMonthDate.getDate();
    }

    if (months < 0) {
        years--;
        months += 12;
    }

    return `${years} سنة و ${months} شهر و ${days} يوم`;
  };

  const handleStatusChange = (emp: Employee, newStatus: 'Quit' | 'Retired' | 'Active') => {
    const msg = newStatus === 'Quit' ? 'استقالة' : newStatus === 'Retired' ? 'تقاعد (معاش)' : 'عودة للعمل';
    if(window.confirm(`هل أنت متأكد من تغيير حالة الموظف ${emp.name} إلى ${msg}؟`)) {
        saveHistory();
        setEmployees(prev => prev.map(e => e.id === emp.id ? { ...e, status: newStatus } : e));
        showToast('success', `تم تغيير الحالة إلى ${msg}`);
    }
  };

  const handleSaveEmployee = () => {
    if (!form.name || !form.code) {
        showToast('error', 'الاسم والكود حقول مطلوبة');
        return;
    }
    saveHistory();
    const updatedEmp: Employee = {
        id: form.id || Date.now().toString(),
        name: form.name,
        code: form.code,
        jobTitle: form.jobTitle || '',
        category: form.category || 'الحركة',
        annualBalance: Number(form.annualBalance) || 21,
        hireDate: form.hireDate,
        birthDate: form.birthDate,
        phoneNumber: form.phoneNumber,
        phoneNumber2: form.phoneNumber2,
        photoUrl: form.photoUrl,
        status: form.status || 'Active' // Save status
    };
    if (modalMode === 'ADD') {
        setEmployees(prev => [...prev, updatedEmp]);
        showToast('success', 'تم إضافة الموظف بنجاح');
    } else {
        setEmployees(prev => prev.map(e => e.id === form.id ? updatedEmp : e));
        if (selectedEmployee && selectedEmployee.id === updatedEmp.id) setSelectedEmployee(updatedEmp);
        showToast('success', 'تم تعديل بيانات الموظف');
    }
    setIsModalOpen(false);
  };

  const handleDeleteEmployee = () => {
      if (!form.id) return;
      if (window.confirm('هل أنت متأكد من حذف هذا الموظف؟ لا يمكن التراجع عن هذا الإجراء.')) {
          saveHistory();
          setEmployees(prev => prev.filter(e => e.id !== form.id));
          setAttendanceData(prev => { const n = {...prev}; delete n[form.id!]; return n; });
          setShiftData(prev => { const n = {...prev}; delete n[form.id!]; return n; });
          setPenaltiesData(prev => { const n = {...prev}; delete n[form.id!]; return n; });
          if (selectedEmployee && selectedEmployee.id === form.id) setSelectedEmployee(null);
          setIsModalOpen(false);
          showToast('info', 'تم حذف الموظف');
      }
  };

  const openAddModal = () => {
      setModalMode('ADD');
      setForm({ name: '', code: '', jobTitle: '', category: 'الحركة', annualBalance: 21, phoneNumber: '', phoneNumber2: '', photoUrl: '', status: 'Active' });
      setIsModalOpen(true);
  };

  const openEditModal = (emp: Employee) => {
      setModalMode('EDIT');
      setForm({ ...emp });
      setIsModalOpen(true);
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = (ev) => {
            setForm(prev => ({ ...prev, photoUrl: ev.target?.result as string }));
        };
        reader.readAsDataURL(file);
    }
  };

  const handleImportEmployees = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    saveHistory();
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
        const rows = data.slice(1) as any[]; // Skip header
        
        const newEmployees: Employee[] = [];
        
        rows.forEach((row: any, index: number) => {
           // Expected order based on export: Code, Name, Job, Category, Status, HireDate, BirthDate...
           const code = String(row[0] || '');
           const name = String(row[1] || '');
           
           if (code && name) {
               newEmployees.push({
                   id: Date.now().toString() + index, 
                   code,
                   name,
                   jobTitle: String(row[2] || ''),
                   category: String(row[3] || 'الحركة'),
                   status: (row[4] === 'Quit' || row[4] === 'مستقيل') ? 'Quit' : (row[4] === 'Retired' || row[4] === 'معاش') ? 'Retired' : 'Active',
                   hireDate: row[5] ? String(row[5]) : undefined,
                   birthDate: row[6] ? String(row[6]) : undefined,
                   annualBalance: Number(row[9]) || 21,
                   phoneNumber: row[10] ? String(row[10]) : undefined,
                   phoneNumber2: row[11] ? String(row[11]) : undefined,
               });
           }
        });

        setEmployees((prev: Employee[]) => {
            const codeMap = new Map<string, Employee>(prev.map(p => [String(p.code), p]));
            
            newEmployees.forEach(n => {
                if (codeMap.has(n.code)) {
                    // Update existing
                    const existing = codeMap.get(n.code)!;
                    codeMap.set(n.code, { ...n, id: existing.id, photoUrl: existing.photoUrl });
                } else {
                    // Add new
                    codeMap.set(n.code, n);
                }
            });
            return Array.from(codeMap.values());
        });
        showToast('success', `تم تحديث/إضافة ${newEmployees.length} موظف`);
      } catch (err) {
        showToast('error', 'فشل استيراد الملف، تأكد من الصيغة');
      }
    };
    reader.readAsBinaryString(file);
    e.target.value = '';
  };

  const handleImportDaily = (e: React.ChangeEvent<HTMLInputElement>) => {
     const file = e.target.files?.[0];
     if (!file) return;
     
     saveHistory(); 
     
     const reader = new FileReader();
     reader.onload = (evt) => {
        try {
            const bstr = evt.target?.result;
            const wb = XLSX.read(bstr, { type: 'binary' });
            const wsname = wb.SheetNames[0];
            const ws = wb.Sheets[wsname];
            // header: 1 produces array of arrays
            const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
            
            if (!data || data.length === 0) {
                showToast('error', 'الملف فارغ');
                return;
            }

            const headerRow = data[0] as string[];
            // Find Code Column
            let codeIndex = headerRow.findIndex(h => h && String(h).includes('الكود'));
            if (codeIndex === -1) codeIndex = headerRow.findIndex(h => h && String(h).toLowerCase().includes('code'));
            
            if (codeIndex === -1) { 
                showToast('error', 'لم يتم العثور على عمود "الكود"'); 
                return; 
            }

            // Robust Column Mapping
            const dayColIndices: { index: number, dateKey: string }[] = [];
            
            headerRow.forEach((col, idx) => {
                if (!col) return;
                const colStr = String(col).trim();
                
                // Strategy 1: Exact Match (e.g. "أحد 1")
                let match = daysInMonth.find(d => `${d.dayName} ${d.dayNumber}` === colStr);
                
                // Strategy 2: Match by number only if strictly a number (e.g. "1")
                if (!match && /^\d+$/.test(colStr)) {
                    const dayNum = parseInt(colStr);
                    match = daysInMonth.find(d => d.dayNumber === dayNum);
                }

                // Strategy 3: Loose match (contains day number) - risky but useful
                if (!match) {
                     // Extract first number found
                     const numMatch = colStr.match(/(\d+)/);
                     if (numMatch) {
                         const dayNum = parseInt(numMatch[0]);
                         // Verify it's a plausible day (1-31)
                         if (dayNum >= 1 && dayNum <= 31) {
                             // Check if day name is also present if possible, otherwise accept number
                             // To be safe, let's accept it if it's the only one found for this day number so far?
                             // Simple approach: Match dayNumber
                             match = daysInMonth.find(d => d.dayNumber === dayNum);
                         }
                     }
                }

                if (match) {
                    dayColIndices.push({ index: idx, dateKey: match.dateKey });
                }
            });

            if (dayColIndices.length === 0) { 
                showToast('error', 'لم يتم التعرف على أعمدة الأيام. تأكد من تطابق الشهر.'); 
                return; 
            }

            const rows = data.slice(1) as any[];
            let updatedCount = 0;

            setAttendanceData(prev => {
                const newData = { ...prev }; // Shallow copy of root
                
                rows.forEach(row => {
                    const codeVal = row[codeIndex];
                    if (!codeVal) return;
                    const codeStr = String(codeVal).trim();
                    
                    const emp = employees.find(e => String(e.code) === codeStr);
                    if (emp) {
                        // Deep clone employee record to ensure React detects change
                        const empRecord = { ...(newData[emp.id] || {}) };
                        let hasChanges = false;

                        dayColIndices.forEach(({ index, dateKey }) => {
                            const cellValue = row[index];
                            let valueToSet = 'empty';

                            if (cellValue !== undefined && cellValue !== null) {
                                const label = String(cellValue).trim();
                                if (label !== '' && label !== '-') {
                                    // Use the helper to normalize
                                    const norm = getNormalizedStatus(label);
                                    // Fallback: if normalization returns 'empty' but label has text, try to treat as literal if supported or skip
                                    if (norm !== 'empty') {
                                        valueToSet = norm;
                                    } else {
                                        // It returned empty but label has text? 
                                        // Check fuzzy keywords one last time inside here or trust helper
                                        valueToSet = label; // Allow saving custom text if not matched, assuming table can render string
                                    }
                                }
                            }

                            if (valueToSet === 'empty') {
                                if (empRecord[dateKey]) {
                                    delete empRecord[dateKey];
                                    hasChanges = true;
                                }
                            } else {
                                if (empRecord[dateKey] !== valueToSet) {
                                    empRecord[dateKey] = valueToSet;
                                    hasChanges = true;
                                }
                            }
                        });
                        
                        if (hasChanges) {
                            if (Object.keys(empRecord).length > 0) {
                                newData[emp.id] = empRecord;
                            } else {
                                delete newData[emp.id];
                            }
                            updatedCount++;
                        }
                    }
                });
                return newData;
            });
            
            showToast('success', `تم تحديث ${updatedCount} سجل`);
        } catch (err) {
            console.error(err);
            showToast('error', 'خطأ في الملف');
        }
     };
     reader.readAsBinaryString(file);
     e.target.value = '';
  };

  // --- EXPORT FUNCTIONS ---
  const exportCurrentTableData = () => {
    // Determine headers based on current view matching the table
    const headers = ['#', 'اسم السائق', 'الكود', 'الوظيفة'];
    
    if (showSummary) {
        headers.push(
            'تمام',
            'بدل تطبيق و راحة', // Updated Header
            'بدل عيد',
            'سنوي',
            'متبقي',
            'مرضي',
            'إصابة',
            'غياب',
            'جزاء',
            'غياب باذن'
        );
    }

    // Add days of current month
    daysInMonth.forEach(d => {
        headers.push(`${d.dayName} ${d.dayNumber}`);
    });

    const data = filteredEmployees.map((emp, idx) => {
        const row = [
            idx + 1,
            emp.name,
            emp.code,
            emp.jobTitle
        ];

        if (showSummary) {
            const s = getYearlyStats(emp);
            const penaltyCount = penaltiesData[emp.id]?.length || 0;
            row.push(
                s.workAndMissions,
                s.shiftRestBalance, // Export Balance
                s.holidayAllowances,
                s.annualUsed,
                s.annualRemaining,
                s.sick,
                s.injury,
                s.absent,
                penaltyCount > 0 ? penaltyCount : 0,
                s.absentWithPerm
            );
        }

        // Check if we are exporting from Shift view or Attendance View
        if (activeTab === 'SHIFTS') {
             daysInMonth.forEach(d => {
                const worked = isShiftWorked(emp.id, d.dateKey);
                row.push(worked ? 'تطبيق' : '-');
            });
        } else {
            daysInMonth.forEach(d => {
                const status = getStatus(emp.id, d.dateKey);
                const label = getStatusLabel(status);
                row.push(label || '-');
            });
        }

        return row;
    });

    const ws = XLSX.utils.aoa_to_sheet([headers, ...data]);
    const wb = XLSX.utils.book_new();
    const sheetName = `حضور_${new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(currentDate)}`;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    XLSX.writeFile(wb, `${sheetName}.xlsx`);
    showToast('success', 'تم تصدير سجل الحضور الشهري كما هو');
  };

  const exportEmployees = () => {
    const header = ['الكود', 'الاسم', 'الوظيفة', 'القطاع', 'تاريخ التعيين', 'تاريخ الميلاد', 'السن', 'مدة الخدمة', 'رصيد سنوي', 'هاتف 1', 'هاتف 2', 'الحالة'];
    const data = filteredEmployees.map(emp => [
        emp.code, 
        emp.name, 
        emp.jobTitle, 
        emp.category,
        emp.hireDate, 
        emp.birthDate,
        calculateAge(emp.birthDate),
        calculateServiceYears(emp.hireDate),
        emp.annualBalance,
        emp.phoneNumber, 
        emp.phoneNumber2,
        emp.status || 'Active'
    ]);

    const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "بيانات_الموظفين");
    XLSX.writeFile(wb, "بيانات_الموظفين.xlsx");
    showToast('success', 'تم تصدير بيانات الموظفين');
  };

  const exportHolidays = () => {
    // Headers: Employee Info + Holiday Calculation
    const header = ['الكود', 'الاسم', 'رصيد مستحق', 'تم صرفه', 'متبقي'];
    holidays.forEach(h => header.push(`${h.name} (${h.date})`));

    const data = filteredEmployees.map(emp => {
        const stats = getHolidayStats(emp);
        const row = [emp.code, emp.name, stats.credit, stats.used, stats.remaining];
        
        holidays.forEach(h => {
             const status = getNormalizedStatus(attendanceData[emp.id]?.[h.date]);
             const isWork = status === 'work' || status.startsWith('mission') || status === 'shift_allowance';
             row.push(isWork ? 'حضور' : '-');
        });
        return row;
    });

    const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "رصيد_الاعياد");
    XLSX.writeFile(wb, "تقرير_رصيد_الاعياد.xlsx");
    showToast('success', 'تم تصدير تقرير الأعياد');
  };

  const exportPenalties = () => {
    const header = ['التاريخ', 'اسم الموظف', 'الكود', 'قيمة الجزاء', 'السبب'];
    const data: any[] = [];
    
    Object.entries(penaltiesData).forEach(([empId, records]) => {
        const emp = employees.find(e => e.id === empId);
        // Cast records to expected type to avoid TS 'unknown' error
        if (Array.isArray(records)) {
             records.forEach((p: PenaltyRecord) => {
                 data.push([
                     p.date,
                     emp?.name || 'غير معروف',
                     emp?.code || '',
                     p.amount,
                     p.reason
                 ]);
             });
        }
    });

    // Sort by date desc
    data.sort((a, b) => new Date(b[0]).getTime() - new Date(a[0]).getTime());

    const ws = XLSX.utils.aoa_to_sheet([header, ...data]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "الجزاءات");
    XLSX.writeFile(wb, "سجل_الجزاءات.xlsx");
    showToast('success', 'تم تصدير سجل الجزاءات');
  };

  const handleUpdateHoliday = (index: number, field: keyof Holiday, value: string) => {
    saveHistory();
    const newHolidays = [...holidays];
    newHolidays[index] = { ...newHolidays[index], [field]: value };
    setHolidays(newHolidays);
  };
  const handleAddHoliday = () => {
      saveHistory();
      setHolidays([...holidays, { name: 'مناسبة جديدة', date: '2026-01-01' }]);
  }
  const handleDeleteHoliday = (index: number) => {
    if (window.confirm('هل أنت متأكد من حذف هذه المناسبة؟')) {
        saveHistory();
        setHolidays(holidays.filter((_, i) => i !== index));
        showToast('info', 'تم حذف المناسبة');
    }
  };

  // --- PENALTY ACTIONS ---
  const addPenalty = () => {
    if (!pEmpId || !pDate || !pAmount || !pReason) {
       showToast('error', 'يرجى ملء جميع الحقول المطلوبة');
       return;
    }

    saveHistory();

    const newPenalty: PenaltyRecord = {
       id: Date.now().toString(),
       date: pDate,
       reason: pReason,
       amount: pAmount
    };

    setPenaltiesData(prev => ({
       ...prev,
       [pEmpId]: [...(prev[pEmpId] || []), newPenalty]
    }));

    // Reset Form fields except Driver and Date (often repetitive)
    setPAmount('');
    setPReason('');
    showToast('success', 'تم تسجيل الجزاء بنجاح');
  };

  const removePenalty = (empId: string, pId: string) => {
     if (window.confirm('هل أنت متأكد من حذف هذا الجزاء؟')) {
        saveHistory();
        setPenaltiesData(prev => ({
           ...prev,
           [empId]: prev[empId].filter(p => p.id !== pId)
        }));
        showToast('info', 'تم حذف الجزاء');
     }
  };

  const getYearlyStats = (emp: Employee) => {
    const stats = { workAndMissions: 0, allowances: 0, shiftRestBalance: 0, holidayAllowances: 0, annualUsed: 0, annualRemaining: emp.annualBalance || 21, sick: 0, injury: 0, absent: 0, absentWithPerm: 0 };
    holidays.forEach(h => {
        const raw = attendanceData[emp.id]?.[h.date];
        const status = getNormalizedStatus(raw);
        if (status === 'work' || status.startsWith('mission') || status === 'shift_allowance') stats.holidayAllowances += 2;
    });
    if (attendanceData[emp.id]) {
        Object.entries(attendanceData[emp.id]).forEach(([dateKey, rawStatus]) => {
            const status = getNormalizedStatus(rawStatus);
            const date = new Date(dateKey);
            const isFriday = date.getDay() === 5;
            if (isFriday && (status === 'work' || status.startsWith('mission'))) stats.shiftRestBalance += 1;
            if (status === 'rest_allowance' || status === 'shift_allowance') {
               stats.shiftRestBalance -= 1;
               stats.allowances++;
            } else if ((status.endsWith('_allowance') && status !== 'holiday_allowance') || status === 'rest') {
               if (status !== 'rest_allowance' && status !== 'shift_allowance') stats.allowances++;
            }
            if (status === 'work' || status.startsWith('mission')) stats.workAndMissions++;
            else if (status === 'holiday_allowance') stats.holidayAllowances--;
            else if (status === 'annual') stats.annualUsed++;
            else if (status === 'sick') stats.sick++;
            else if (status === 'injury') stats.injury++;
            else if (status === 'absent') stats.absent++;
            else if (status === 'absent_with_perm') stats.absentWithPerm++;
        });
    }
    if (shiftData[emp.id]) {
        Object.values(shiftData[emp.id]).forEach(status => {
            if (status === 'work_shift') stats.shiftRestBalance += 1;
        });
    }
    stats.annualRemaining = Math.max(0, (emp.annualBalance || 21) - stats.annualUsed);
    return stats;
  };

  const getHolidayStats = (emp: Employee) => {
    let credit = 0;
    let used = 0;
    holidays.forEach(h => {
        const status = getNormalizedStatus(attendanceData[emp.id]?.[h.date]);
        if (status === 'work' || status.startsWith('mission') || status === 'shift_allowance') credit += 2;
    });
    if (attendanceData[emp.id]) {
        Object.values(attendanceData[emp.id]).forEach(rawStatus => {
            if (getNormalizedStatus(rawStatus) === 'holiday_allowance') used++;
        });
    }
    return { credit, used, remaining: credit - used };
  };

  const getMonthlyStats = (emp: Employee) => {
      const months = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
      return months.map((name, index) => {
          const monthIndex = index;
          let work = 0, shiftRestBalance = 0, holiday = 0, annual = 0, sick = 0, injury = 0, absent = 0, absentPerm = 0, penalties = 0;
          const year = 2026;
          const daysInM = new Date(year, monthIndex + 1, 0).getDate();
          for (let d = 1; d <= daysInM; d++) {
              const dateKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
              const raw = attendanceData[emp.id]?.[dateKey];
              const status = getNormalizedStatus(raw);
              const isFriday = new Date(dateKey).getDay() === 5;
              const isHoliday = holidays.some(h => h.date === dateKey);
              if (status === 'work' || status.startsWith('mission')) {
                  work++;
                  if (isFriday) shiftRestBalance++;
              }
              if (isHoliday && (status === 'work' || status.startsWith('mission') || status === 'shift_allowance')) holiday += 2;
              if (status === 'holiday_allowance') holiday -= 1;
              if (shiftData[emp.id]?.[dateKey] === 'work_shift') shiftRestBalance++;
              if (status === 'rest_allowance' || status === 'shift_allowance') shiftRestBalance--;
              if (status === 'annual') annual++;
              else if (status === 'sick') sick++;
              else if (status === 'injury') injury++;
              else if (status === 'absent') absent++;
              else if (status === 'absent_with_perm') absentPerm++;
          }
          if (penaltiesData[emp.id]) {
              penalties = penaltiesData[emp.id].filter(p => {
                  const parts = p.date.split(/[-/]/);
                  let pMonth = -1;
                  if (parts.length === 2) pMonth = parseInt(parts[1]) - 1;
                  else if (parts.length === 3) pMonth = parseInt(parts[1]) - 1; 
                  return pMonth === monthIndex;
              }).length;
          }
          return { name, work, shiftRestBalance, holiday, annual, sick, injury, absent, penalties, absentPerm };
      });
  };

  const renderEmployeeDetailView = () => {
      if (!selectedEmployee) return null;
      const emp = selectedEmployee;
      const monthlyStats = getMonthlyStats(emp);
      
      const totalStats = monthlyStats.reduce((acc, curr) => ({
          work: acc.work + curr.work,
          shiftRestBalance: acc.shiftRestBalance + curr.shiftRestBalance,
          holiday: acc.holiday + curr.holiday,
          annual: acc.annual + curr.annual,
          sick: acc.sick + curr.sick,
          injury: acc.injury + curr.injury,
          absent: acc.absent + curr.absent,
          penalties: acc.penalties + curr.penalties,
          absentPerm: acc.absentPerm + curr.absentPerm
      }), { work: 0, shiftRestBalance: 0, holiday: 0, annual: 0, sick: 0, injury: 0, absent: 0, penalties: 0, absentPerm: 0 });

      const remainingAnnual = (emp.annualBalance || 21) - totalStats.annual;
      
      const getBalanceColor = (val: number) => {
          if (val > 0) return "bg-emerald-50 text-emerald-800";
          if (val < 0) return "bg-red-50 text-red-800";
          return "bg-blue-50 text-blue-800";
      };
      
      const getTotalBalanceColor = (val: number) => {
          if (val > 0) return "bg-emerald-900";
          if (val < 0) return "bg-red-900";
          return "bg-blue-900";
      };

      return (
          <div className="flex-1 overflow-auto p-6 bg-slate-100">
              <div className="max-w-7xl mx-auto space-y-6">
                  <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-200 relative overflow-hidden">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 relative z-10">
                          <div className="flex-1 text-right">
                              <h1 className="text-4xl font-black text-slate-800 mb-2">{emp.name}</h1>
                              <div className="flex flex-wrap gap-3 items-center mb-6">
                                  <span className="bg-blue-50 text-blue-700 px-4 py-1.5 rounded-xl text-lg font-bold flex items-center gap-2"><Briefcase className="w-5 h-5" /> {emp.jobTitle}</span>
                                  <span className="bg-slate-100 text-slate-700 px-4 py-1.5 rounded-xl text-lg font-bold font-mono">#{emp.code}</span>
                                  {emp.phoneNumber && (
                                      <a href={`https://wa.me/2${emp.phoneNumber.replace(/^0+/, '')}`} target="_blank" rel="noreferrer" className="bg-green-50 text-green-700 px-4 py-1.5 rounded-xl text-lg font-bold flex items-center gap-2 hover:bg-green-100 transition-colors">
                                          <Phone className="w-5 h-5" /> {emp.phoneNumber}
                                      </a>
                                  )}
                              </div>
                              <div className="grid grid-cols-2 md:grid-cols-4 gap-x-12 gap-y-8 text-base">
                                  <div><p className="text-slate-400 font-bold mb-1">تاريخ الميلاد</p><p className="font-black text-slate-800 text-2xl">{emp.birthDate || '-'}</p></div>
                                  <div><p className="text-slate-400 font-bold mb-1">السن</p><p className="font-black text-slate-800 text-2xl">{calculateAge(emp.birthDate)} سنة</p></div>
                                  <div><p className="text-slate-400 font-bold mb-1">تاريخ التعيين</p><p className="font-black text-slate-800 text-2xl">{emp.hireDate || '-'}</p></div>
                                  <div><p className="text-slate-400 font-bold mb-1">مدة الخدمة</p><p className="font-black text-slate-800 text-2xl">{calculateServiceYears(emp.hireDate)} سنة</p></div>
                                  <div><p className="text-slate-400 font-bold mb-1">المتبقي للتقاعد</p><p className="font-black text-slate-800 text-2xl">{calculateRetirementRemaining(emp.birthDate)}</p></div>
                                  <div><p className="text-slate-400 font-bold mb-1">القطاع</p><p className="font-black text-slate-800 text-2xl">{emp.category}</p></div>
                              </div>
                          </div>
                          <div className="flex flex-col items-center gap-4 no-print">
                              <div className="w-40 h-40 rounded-full bg-slate-200 border-8 border-white shadow-xl overflow-hidden relative">
                                  {emp.photoUrl ? <img src={emp.photoUrl} alt={emp.name} className="w-full h-full object-cover" /> : <UserCircle className="w-full h-full text-slate-400" />}
                              </div>
                              <button onClick={() => openEditModal(emp)} className="bg-blue-50 text-blue-600 hover:bg-blue-100 px-8 py-3 rounded-xl font-bold transition-colors w-full text-lg shadow-sm">تعديل البيانات</button>
                          </div>
                      </div>
                  </div>

                  <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                      <div className="p-6 border-b bg-slate-50">
                          <h3 className="text-2xl font-black text-slate-800">ملخص الحضور السنوي لعام 2026</h3>
                      </div>
                      <div className="overflow-x-auto">
                          <table className="w-full text-right border-collapse">
                              <thead>
                                  <tr className="bg-slate-100 text-slate-600 text-base font-black h-14">
                                      <th className="p-4 border-b">الشهر</th>
                                      <th className="p-4 border-b text-center bg-emerald-700 text-white min-w-[100px]">تمام</th>
                                      <th className="p-4 border-b text-center bg-blue-700 text-white min-w-[120px]">بدل تطبيق و راحة</th>
                                      <th className="p-4 border-b text-center bg-indigo-700 text-white min-w-[100px]">بدل عيد</th>
                                      <th className="p-4 border-b text-center bg-yellow-600 text-white min-w-[100px]">سنوي</th>
                                      <th className="p-4 border-b text-center bg-emerald-600 text-white min-w-[80px]">متبقي</th>
                                      <th className="p-4 border-b text-center bg-slate-800 text-white min-w-[100px]">مرضي</th>
                                      <th className="p-4 border-b text-center bg-slate-800 text-white min-w-[100px]">إصابة</th>
                                      <th className="p-4 border-b text-center bg-red-700 text-white min-w-[100px]">غياب</th>
                                      <th className="p-4 border-b text-center bg-red-700 text-white min-w-[80px]">جزاء</th>
                                      <th className="p-4 border-b text-center bg-orange-700 text-white min-w-[120px]">غياب باذن</th>
                                  </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-lg font-bold text-slate-800">
                                  {monthlyStats.map((stat, idx) => (
                                      <tr key={idx} className="hover:bg-slate-50 transition-colors h-14">
                                          <td className="p-4 font-black bg-slate-50 text-slate-600">{stat.name}</td>
                                          <td className="p-4 text-center bg-emerald-50 text-emerald-800 border-l border-white">{stat.work || '-'}</td>
                                          <td className={`p-4 text-center border-l border-white ${getBalanceColor(stat.shiftRestBalance)}`}>{stat.shiftRestBalance !== 0 ? stat.shiftRestBalance : '-'}</td>
                                          <td className="p-4 text-center bg-indigo-50 text-indigo-800 border-l border-white">{stat.holiday || '-'}</td>
                                          <td className="p-4 text-center bg-yellow-50 text-yellow-800 border-l border-white">{stat.annual || '-'}</td>
                                          <td className="p-4 text-center bg-emerald-50 text-emerald-900 border-l border-white text-base opacity-50">-</td>
                                          <td className="p-4 text-center bg-slate-100 text-slate-800 border-l border-white">{stat.sick || '-'}</td>
                                          <td className="p-4 text-center bg-slate-100 text-slate-900 border-l border-white">{stat.injury || '-'}</td>
                                          <td className="p-4 text-center bg-red-50 text-red-700 border-l border-white">{stat.absent || '-'}</td>
                                          <td className="p-4 text-center bg-red-50 text-red-700 border-l border-white">{stat.penalties || '-'}</td>
                                          <td className="p-4 text-center bg-orange-50 text-orange-800 border-l border-white">{stat.absentPerm || '-'}</td>
                                      </tr>
                                  ))}
                                  <tr className="bg-slate-800 text-white h-16 text-xl">
                                      <td className="p-4 font-black border-t-4 border-slate-600">الإجمالي</td>
                                      <td className="p-4 text-center font-black bg-emerald-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.work}</td>
                                      <td className={`p-4 text-center font-black border-t-4 border-slate-600 border-l border-slate-700 ${getTotalBalanceColor(totalStats.shiftRestBalance)}`}>{totalStats.shiftRestBalance}</td>
                                      <td className="p-4 text-center font-black bg-indigo-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.holiday}</td>
                                      <td className="p-4 text-center font-black bg-yellow-700 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.annual}</td>
                                      <td className="p-4 text-center font-black bg-emerald-800 border-t-4 border-slate-600 border-l border-slate-700">{remainingAnnual}</td>
                                      <td className="p-4 text-center font-black bg-slate-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.sick}</td>
                                      <td className="p-4 text-center font-black bg-slate-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.injury}</td>
                                      <td className="p-4 text-center font-black bg-red-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.absent}</td>
                                      <td className="p-4 text-center font-black bg-red-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.penalties}</td>
                                      <td className="p-4 text-center font-black bg-orange-900 border-t-4 border-slate-600 border-l border-slate-700">{totalStats.absentPerm}</td>
                                  </tr>
                              </tbody>
                          </table>
                      </div>
                  </div>
              </div>
          </div>
      );
  };

  const renderAttendanceView = () => (
    <div 
        className="flex-1 overflow-auto custom-scrollbar relative outline-none" 
        tabIndex={0} 
        onKeyDown={handleGridKeyDown}
    >
      <datalist id="status-options">
          {STATUS_OPTIONS.map(o => <option key={o.value} value={o.label} />)}
      </datalist>
      <table className="min-w-full border-separate border-spacing-0 bg-white text-right">
        <thead className="sticky top-0 z-40 bg-slate-500 text-white shadow-sm">
          <tr className="text-base font-black h-20 uppercase">
            <th className="sticky right-0 z-50 bg-slate-500 p-2 border-b border-gray-400 w-12 min-w-[48px] text-center">#</th>
            <th className="sticky right-12 z-50 bg-slate-500 p-2 border-b border-gray-400 min-w-[320px] max-w-[320px] sticky-name-shadow text-right">اسم السائق</th>
            <th className="sticky right-[368px] z-50 bg-slate-500 p-2 border-b border-gray-400 text-center w-28 min-w-[112px]">الكود</th>
            <th className="sticky right-[480px] z-50 bg-slate-500 p-2 border-b border-gray-400 text-center w-32 min-w-[128px] sticky-name-shadow">الوظيفة</th>
            
            {showSummary && (
              <>
                <th className="p-2 border-b border-gray-400 bg-emerald-700 text-white text-center w-16 min-w-[64px]">تمام</th>
                <th className="p-2 border-b border-gray-400 bg-blue-700 text-white text-center w-20 min-w-[80px]" title="الرصيد: (جمعة عمل + صفحة التطبيق) - (بدل راحة + بدل تطبيق)">بدل تطبيق و راحة</th>
                <th className="p-2 border-b border-gray-400 bg-indigo-700 text-white text-center w-16 min-w-[64px]">بدل عيد</th>
                <th className="p-2 border-b border-gray-400 bg-yellow-600 text-white text-center w-16 min-w-[64px]">سنوي</th>
                <th className="p-2 border-b border-gray-400 bg-emerald-600 text-white text-center w-16 min-w-[64px]">متبقي</th>
                <th className="p-2 border-b border-gray-400 bg-slate-800 text-white text-center w-16 min-w-[64px]">مرضي</th>
                <th className="p-2 border-b border-gray-400 bg-slate-800 text-white text-center w-16 min-w-[64px]">إصابة</th>
                <th className="p-2 border-b border-gray-400 bg-red-700 text-white text-center w-16 min-w-[64px]">غياب</th>
                <th className="p-2 border-b border-gray-400 bg-red-700 text-white text-center w-12 min-w-[48px]" title="عدد الجزاءات">جزاء</th>
                <th className="p-2 border-b border-gray-400 bg-orange-700 text-white text-center w-20 min-w-[80px]">غياب باذن</th>
              </>
            )}

            {daysInMonth.map(d => (
              <th 
                  key={d.dateKey} 
                  className={`min-w-[100px] border-b border-gray-400 text-center border-l border-gray-400 relative group
                  ${d.isHoliday ? 'bg-indigo-600 text-white' : d.isFriday ? 'bg-red-800' : ''}`}
              >
                <div className="absolute top-1 left-1 opacity-0 group-hover:opacity-100 transition-opacity z-10 no-print">
                     <button 
                        onClick={(e) => { e.stopPropagation(); setActiveHeaderMenu(activeHeaderMenu === d.dateKey ? null : d.dateKey); }}
                        className="p-1 rounded-md bg-black/20 hover:bg-black/40 text-white"
                     >
                        <MoreVertical className="w-3 h-3" />
                     </button>
                </div>
                {activeHeaderMenu === d.dateKey && (
                    <div className="absolute top-8 left-0 z-50 bg-white rounded-lg shadow-xl border border-slate-200 w-56 text-right overflow-hidden animate-in fade-in zoom-in-95 duration-100 origin-top-left no-print">
                         <div className="p-2 text-xs font-bold text-slate-400 border-b bg-slate-50">إجراءات سريعة لليوم</div>
                         <button onClick={() => handleBulkAction(d.dateKey, 'FILL_WORK')} className="w-full text-right px-3 py-2 text-sm font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2"><CheckCircle2 className="w-4 h-4" /> ملء الكل "منتظم"</button>
                         <button onClick={() => handleBulkAction(d.dateKey, 'FILL_REST')} className="w-full text-right px-3 py-2 text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2"><Coffee className="w-4 h-4" /> ملء الكل "راحة"</button>
                         <div className="border-t my-1"></div>
                         <button onClick={() => handleBulkPrintLeaves(d.dateKey)} className="w-full text-right px-3 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2"><Printer className="w-4 h-4" /> طباعة نماذج الأجازات</button>
                         <div className="border-t my-1"></div>
                         <button onClick={() => handleBulkAction(d.dateKey, 'CLEAR')} className="w-full text-right px-3 py-2 text-sm font-bold text-red-600 hover:bg-red-50 flex items-center gap-2"><Eraser className="w-4 h-4" /> مسح هذا اليوم</button>
                    </div>
                )}
                {d.isHoliday && <div className="absolute top-1 left-0 right-0 text-[10px] font-medium bg-indigo-700 py-0.5 px-1 truncate leading-tight">{d.holidayName}</div>}
                <div className={`flex flex-col items-center justify-center h-full ${d.isHoliday ? 'pt-4' : ''}`}>
                    <div className="text-sm opacity-70 mb-1">{d.dayName}</div>
                    <div className="text-2xl font-black">{d.dayNumber}</div>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-300">
          {filteredEmployees.map((emp, idx) => {
            const s = getYearlyStats(emp);
            const penaltyCount = penaltiesData[emp.id]?.length || 0;
            const rowClass = emp.jobTitle.includes('مشرف') ? "bg-slate-100 hover:bg-slate-200" : "hover:bg-blue-50/50";
            const stickyBg = emp.jobTitle.includes('مشرف') ? "bg-slate-200" : "bg-white";
            let balanceColorClass = "bg-blue-50 text-blue-700";
            if (s.shiftRestBalance > 0) balanceColorClass = "bg-emerald-100 text-emerald-800";
            else if (s.shiftRestBalance < 0) balanceColorClass = "bg-red-100 text-red-800";

            return (
              <tr key={emp.id} className={`${rowClass} group transition-colors`}>
                <td className={`sticky right-0 z-30 ${stickyBg} p-3 text-center text-slate-500 font-mono text-base border-b border-gray-300`}>{idx + 1}</td>
                <td className={`sticky right-12 z-30 ${stickyBg} p-3 border-b border-gray-300 min-w-[320px] max-w-[320px]`}>
                    <div className="flex items-center justify-between gap-2 w-full">
                        <button onClick={() => setSelectedEmployee(emp)} className="font-bold text-slate-800 truncate text-lg text-right flex-1 hover:text-blue-600 hover:underline">{emp.name}</button>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity no-print">
                             <button onClick={(e) => { e.stopPropagation(); openEditModal(emp); }} className="p-1.5 bg-white/50 hover:bg-white text-slate-400 hover:text-blue-600 rounded-lg shadow-sm border border-transparent hover:border-slate-200 transition-all"><Edit className="w-4 h-4" /></button>
                             <button onClick={(e) => { e.stopPropagation(); if(confirm('هل أنت متأكد من حذف هذا الموظف وسجلاته؟')) { saveHistory(); setEmployees(prev => prev.filter(e => e.id !== emp.id)); showToast('info', 'تم حذف الموظف'); } }} className="p-1.5 bg-white/50 hover:bg-white text-slate-400 hover:text-red-600 rounded-lg shadow-sm border border-transparent hover:border-slate-200 transition-all"><Trash2 className="w-4 h-4" /></button>
                        </div>
                    </div>
                </td>
                <td className={`sticky right-[368px] z-30 ${stickyBg} p-3 text-center border-b border-gray-300 font-mono font-black text-slate-500 text-base`}>{emp.code}</td>
                <td className={`sticky right-[480px] z-30 ${stickyBg} p-3 text-center border-b border-gray-300 text-base font-bold text-slate-600 sticky-name-shadow`}>{emp.jobTitle}</td>
                
                {showSummary && (
                  <>
                    <td className="p-2 text-center border-b border-gray-300 bg-emerald-50 text-emerald-700 font-black text-base">{s.workAndMissions}</td>
                    <td className={`p-2 text-center border-b border-gray-300 font-black text-base ${balanceColorClass}`}>{s.shiftRestBalance}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-indigo-50 text-indigo-700 font-black text-base">{s.holidayAllowances}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-yellow-50 text-yellow-800 font-black text-base">{s.annualUsed}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-emerald-100 text-emerald-900 font-black text-base">{s.annualRemaining}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-slate-100 text-slate-700 font-black text-base">{s.sick}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-slate-100 text-slate-900 font-black text-base">{s.injury}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-red-50 text-red-700 font-black text-base">{s.absent}</td>
                    <td className={`p-2 text-center border-b border-gray-300 bg-red-50 text-red-700 font-black text-base`}>{penaltyCount > 0 ? penaltyCount : '-'}</td>
                    <td className="p-2 text-center border-b border-gray-300 bg-orange-50 text-orange-700 font-black text-base">{s.absentWithPerm}</td>
                  </>
                )}

                {daysInMonth.map(d => {
                  const status = getStatus(emp.id, d.dateKey);
                  const isEditing = editingCell?.empId === emp.id && editingCell?.dateKey === d.dateKey;
                  const isFocused = focusedCell?.empId === emp.id && focusedCell?.dateKey === d.dateKey;
                  const colBg = d.isHoliday ? 'bg-indigo-50' : d.isFriday ? 'bg-red-50' : '';
                  const label = status === 'rest' ? 'راحة' : getStatusLabel(status);
                  const textSizeClass = label.length > 20 ? 'text-[9px] leading-3 font-bold' : label.length > 15 ? 'text-[10px] leading-tight font-bold' : label.length > 8 ? 'text-xs leading-tight font-bold' : 'text-lg font-black';
                  
                  return (
                    <td 
                      key={d.dateKey} 
                      id={`cell-${emp.id}-${d.dateKey}`}
                      className={`p-0 border-b border-l border-gray-300 h-14 min-w-[100px] ${colBg} relative`}
                    >
                      {isFocused && (
                          <div className="absolute inset-0 border-[3px] border-blue-600 z-20 pointer-events-none shadow-sm"></div>
                      )}
                      {isEditing ? (
                          <input 
                            autoFocus list="status-options"
                            className="w-full h-full text-center outline-none border-none text-lg font-black bg-white text-slate-900 shadow-inner" 
                            defaultValue={getStatusLabel(status)}
                            onFocus={(e) => e.target.select()}
                            onBlur={(e) => saveStatus(emp.id, d.dateKey, e.target.value)}
                            onKeyDown={(e) => { 
                                if(e.key === 'Enter') { 
                                    e.currentTarget.blur(); 
                                    setEditingCell(null);
                                    // Optionally move down after enter
                                    const currentIndex = filteredEmployees.findIndex(e => e.id === emp.id);
                                    if (currentIndex < filteredEmployees.length - 1) {
                                        setFocusedCell({ empId: filteredEmployees[currentIndex + 1].id, dateKey: d.dateKey });
                                    }
                                }
                                if(e.key === 'Escape') setEditingCell(null);
                            }}
                          />
                      ) : (
                          <div 
                            onClick={(e) => handleCellClick(emp.id, d.dateKey, e)}
                            className={`w-full h-full flex items-center justify-center ${textSizeClass} text-center px-0.5 cursor-pointer transition-all hover:brightness-95 ${getStatusClass(status)}`}
                          >
                            {label}
                          </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderShiftsView = () => (
    <div className="flex-1 overflow-auto custom-scrollbar relative">
      <table className="min-w-full border-separate border-spacing-0 bg-white text-right">
        <thead className="sticky top-0 z-40 bg-purple-800 text-white shadow-sm">
          <tr className="text-base font-black h-20 uppercase">
            <th className="sticky right-0 z-50 bg-purple-800 p-2 border-b border-purple-600 w-12 min-w-[48px] text-center">#</th>
            <th className="sticky right-12 z-50 bg-purple-800 p-2 border-b border-purple-600 min-w-[320px] max-w-[320px] text-right">اسم السائق</th>
            <th className="sticky right-[368px] z-50 bg-purple-900 p-2 border-b border-purple-600 text-center w-28 min-w-[112px]">الكود</th>
            <th className="sticky right-[480px] z-50 bg-purple-900 p-2 border-b border-purple-600 text-center w-32 min-w-[128px] sticky-name-shadow">الوظيفة</th>
            <th className="p-2 border-b border-purple-600 bg-purple-950 text-center w-24 min-w-[96px]">رصيد التطبيق</th>
            {daysInMonth.map(d => (
              <th key={d.dateKey} className={`min-w-[60px] border-b border-purple-600 text-center border-l border-purple-600 relative group ${d.isHoliday ? 'bg-indigo-600 text-white' : d.isFriday ? 'bg-red-800' : ''}`}>
                {d.isHoliday && <div className="absolute top-1 left-0 right-0 text-[10px] font-medium bg-indigo-700 py-0.5 px-1 truncate leading-tight">{d.holidayName}</div>}
                <div className={`flex flex-col items-center justify-center h-full ${d.isHoliday ? 'pt-4' : ''}`}>
                    <div className="text-sm opacity-70 mb-1">{d.dayName}</div>
                    <div className="text-2xl font-black">{d.dayNumber}</div>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-purple-100">
          {filteredEmployees.map((emp, idx) => {
            const s = getYearlyStats(emp);
            return (
              <tr key={emp.id} className="hover:bg-purple-50 transition-colors">
                <td className="sticky right-0 z-30 bg-white p-3 text-center text-slate-500 font-mono text-base border-b border-purple-100">{idx + 1}</td>
                <td className="sticky right-12 z-30 bg-white p-3 border-b border-purple-100 min-w-[320px] max-w-[320px] font-bold text-slate-800">{emp.name}</td>
                <td className="sticky right-[368px] z-30 bg-white p-3 text-center border-b border-purple-100 font-mono font-black text-slate-500 text-base">{emp.code}</td>
                <td className="sticky right-[480px] z-30 bg-white p-3 text-center border-b border-purple-100 text-base font-bold text-slate-600 sticky-name-shadow">{emp.jobTitle}</td>
                <td className={`p-3 text-center border-b border-purple-100 text-lg font-black ${s.shiftRestBalance >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{s.shiftRestBalance}</td>
                {daysInMonth.map(d => {
                  const worked = isShiftWorked(emp.id, d.dateKey);
                  const colBg = d.isHoliday ? 'bg-indigo-50' : d.isFriday ? 'bg-red-50' : '';
                  return (
                    <td key={d.dateKey} className={`p-0 border-b border-l border-purple-100 h-14 min-w-[60px] ${colBg}`}>
                        <div onClick={() => toggleShift(emp.id, d.dateKey)} className={`w-full h-full flex items-center justify-center cursor-pointer transition-all hover:bg-purple-200 ${worked ? 'bg-purple-600 text-white' : 'text-transparent'}`}><span className="text-xl font-bold">✓</span></div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const renderEmployeesView = () => (
    <div className="flex-1 overflow-auto custom-scrollbar relative">
      <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center sticky top-0 z-30">
          <div className="flex items-center gap-3">
              <span className="text-slate-500 font-bold text-sm">عرض حالة الموظفين:</span>
              <div className="flex bg-slate-200 p-1 rounded-lg">
                  <button 
                      onClick={() => setEmployeeStatusFilter('Active')}
                      className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${employeeStatusFilter === 'Active' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                      <UserCheck className="w-4 h-4" />
                      على قوة العمل
                  </button>
                  <button 
                      onClick={() => setEmployeeStatusFilter('Archived')}
                      className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all flex items-center gap-2 ${employeeStatusFilter === 'Archived' ? 'bg-white text-red-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                  >
                      <Archive className="w-4 h-4" />
                      مستقيل / معاش
                  </button>
              </div>
          </div>
      </div>

      <table className="min-w-full border-separate border-spacing-0 bg-white text-right">
        <thead className="sticky top-[73px] z-40 bg-slate-900 text-white shadow-sm">
          <tr className="text-sm font-bold border-b border-slate-700 h-14">
             {/* Width adjustments applied here */}
             <th className="sticky right-0 z-50 bg-slate-900 p-2 border-b border-slate-700 w-12 text-center">#</th>
             <th className="sticky right-12 z-50 bg-slate-900 p-2 border-b border-slate-700 w-[20%] min-w-[280px] max-w-[280px] sticky-name-shadow text-right">اسم السائق</th>
             <th className="p-2 border-b border-slate-700 w-[8%] text-center">الكود</th>
             <th className="p-2 border-b border-slate-700 w-[10%]">الوظيفة</th>
             <th className="p-2 border-b border-slate-700 w-[8%] text-center">القطاع</th>
             <th className="p-2 border-b border-slate-700 w-[8%] text-center">الحالة</th>
             <th className="p-2 border-b border-slate-700 w-[8%] text-center">تاريخ التعيين</th>
             <th className="p-2 border-b border-slate-700 w-[5%] text-center">السن</th>
             <th className="p-2 border-b border-slate-700 w-[5%] text-center">الخدمة</th>
             <th className="p-2 border-b border-slate-700 w-[10%] text-center">المتبقي على المعاش</th>
             <th className="p-2 border-b border-slate-700 w-[5%] text-center">رصيد</th>
             <th className="p-2 border-b border-slate-700 w-[8%] text-center">هاتف 1</th>
             <th className="p-2 border-b border-slate-700 w-[5%] text-center">إجراءات</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm font-bold">
           {filteredEmployees.map((emp, idx) => (
              <tr key={emp.id} className="hover:bg-blue-50/50 transition-colors group">
                 <td className="sticky right-0 z-30 bg-white p-3 text-center text-blue-600 font-mono text-base border-b border-slate-100">{idx + 1}</td>
                 <td className="sticky right-12 z-30 bg-white p-3 border-b border-slate-100 sticky-name-shadow font-bold text-slate-800 truncate" title={emp.name}>
                    {emp.name}
                 </td>
                 <td className="p-3 text-center font-mono text-slate-600 border-b border-slate-100">{emp.code}</td>
                 <td className="p-3 text-slate-600 border-b border-slate-100 text-xs truncate" title={emp.jobTitle}>{emp.jobTitle}</td>
                 <td className="p-3 text-center border-b border-slate-100 text-xs">{emp.category}</td>
                 <td className="p-3 text-center border-b border-slate-100">
                    <span className={`px-2 py-1 rounded text-[10px] font-bold ${emp.status === 'Quit' ? 'bg-red-100 text-red-700' : emp.status === 'Retired' ? 'bg-orange-100 text-orange-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        {emp.status === 'Quit' ? 'مستقيل' : emp.status === 'Retired' ? 'معاش' : 'نشط'}
                    </span>
                 </td>
                 <td className="p-3 text-center font-mono text-slate-600 border-b border-slate-100">{emp.hireDate || '-'}</td>
                 <td className="p-3 text-center text-slate-600 border-b border-slate-100">{calculateAge(emp.birthDate)} سنة</td>
                 <td className="p-3 text-center text-blue-600 border-b border-slate-100">{calculateServiceYears(emp.hireDate)} سنة</td>
                 <td className="p-3 text-center text-orange-600 border-b border-slate-100 text-xs">{calculateRetirementRemaining(emp.birthDate)}</td>
                 <td className="p-3 text-center font-black text-green-600 border-b border-slate-100 text-lg">{emp.annualBalance}</td>
                 <td className="p-3 text-center font-mono text-slate-600 border-b border-slate-100 text-xs">{emp.phoneNumber || '-'}</td>
                 <td className="p-3 text-center border-b border-slate-100">
                    <div className="flex justify-center items-center gap-1">
                        <button onClick={() => openEditModal(emp)} className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="تعديل"><Edit className="w-4 h-4" /></button>
                        
                        {emp.status === 'Active' ? (
                            <>
                                <button onClick={() => handleStatusChange(emp, 'Quit')} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="تسجيل استقالة">
                                    <UserMinus className="w-4 h-4" />
                                </button>
                                <button onClick={() => handleStatusChange(emp, 'Retired')} className="p-1.5 text-orange-500 hover:bg-orange-50 rounded-lg transition-colors" title="تسجيل معاش">
                                    <Clock className="w-4 h-4" />
                                </button>
                            </>
                        ) : (
                            <button onClick={() => handleStatusChange(emp, 'Active')} className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="إعادة للعمل">
                                <UserCheck className="w-4 h-4" />
                            </button>
                        )}
                        
                        <div className="w-px h-4 bg-slate-200 mx-1"></div>
                        
                        <button onClick={() => { 
                            if(window.confirm('هل أنت متأكد من حذف هذا الموظف؟ (لا يمكن التراجع عن الحذف النهائي)')) {
                                saveHistory();
                                setEmployees(prev => prev.filter(e => e.id !== emp.id));
                                showToast('info', 'تم حذف الموظف نهائياً');
                            }
                        }} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="حذف نهائي"><Trash2 className="w-4 h-4" /></button>
                    </div>
                 </td>
              </tr>
           ))}
        </tbody>
      </table>
    </div>
  );

  const renderHolidaysReportView = () => (
    <div className="flex-1 overflow-auto custom-scrollbar relative">
      <table className="min-w-full border-separate border-spacing-0 bg-white text-right">
        <thead className="sticky top-0 z-40 bg-indigo-900 text-white shadow-sm">
          <tr className="text-sm font-bold h-16">
            <th className="sticky right-0 z-50 bg-indigo-900 p-2 border-b border-indigo-700 w-12 text-center">#</th>
            <th className="sticky right-12 z-50 bg-indigo-900 p-2 border-b border-indigo-700 min-w-[280px] text-right">اسم الموظف</th>
            <th className="p-2 border-b border-indigo-700 bg-indigo-900 text-center w-24">الكود</th>
            <th className="p-2 border-b border-indigo-700 bg-emerald-700 text-center w-24">رصيد مستحق</th>
            <th className="p-2 border-b border-indigo-700 bg-orange-600 text-center w-24">تم صرفه</th>
            <th className="p-2 border-b border-indigo-700 bg-blue-700 text-center w-24">متبقي</th>
            {holidays.map(h => (
                <th key={h.date} className="p-1 border-b border-indigo-700 text-center min-w-[80px] bg-indigo-800">
                    <div className="flex flex-col items-center justify-center h-full">
                        <span className="text-[10px] font-normal opacity-80 mb-1">{h.name}</span>
                        <span className="text-xs font-mono">{h.date}</span>
                    </div>
                </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-sm font-bold">
            {filteredEmployees.map((emp, idx) => {
                const stats = getHolidayStats(emp);
                return (
                    <tr key={emp.id} className="hover:bg-indigo-50/30 transition-colors">
                        <td className="sticky right-0 z-30 bg-white p-3 text-center text-slate-500 font-mono border-b border-slate-100">{idx + 1}</td>
                        <td className="sticky right-12 z-30 bg-white p-3 border-b border-slate-100 font-bold text-slate-800">{emp.name}</td>
                        <td className="p-3 text-center font-mono text-slate-600 border-b border-slate-100">{emp.code}</td>
                        <td className="p-3 text-center font-black text-emerald-700 bg-emerald-50 border-b border-slate-100">{stats.credit}</td>
                        <td className="p-3 text-center font-black text-orange-700 bg-orange-50 border-b border-slate-100">{stats.used}</td>
                        <td className="p-3 text-center font-black text-blue-700 bg-blue-50 border-b border-slate-100">{stats.remaining}</td>
                        {holidays.map(h => {
                            const status = getNormalizedStatus(attendanceData[emp.id]?.[h.date]);
                            const isWork = status === 'work' || status.startsWith('mission') || status === 'shift_allowance';
                            return (
                                <td key={h.date} className="p-2 text-center border-b border-slate-100 border-l border-slate-100">
                                    {isWork ? (
                                        <span className="text-emerald-600 font-black text-xs">✓</span>
                                    ) : (
                                        <span className="text-slate-300">-</span>
                                    )}
                                </td>
                            );
                        })}
                    </tr>
                );
            })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-right font-sans" dir="rtl">
      <Toaster toasts={toasts} onDismiss={dismissToast} />
      
      {/* Header */}
      <header className="bg-white border-b border-slate-200 z-50">
        <div className="flex flex-col">
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-100">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 hover:text-slate-800 transition-colors">
                        <ArrowRight className="w-5 h-5" />
                    </button>
                    <h1 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <Briefcase className="w-6 h-6 text-blue-600" />
                        التمام
                    </h1>
                    <div className="h-6 w-px bg-slate-200 mx-2"></div>
                    <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
                        <button onClick={handleUndo} disabled={!history.length} className="p-1.5 hover:bg-white rounded-md shadow-sm transition-all text-slate-600 disabled:opacity-30"><Undo2 className="w-4 h-4" /></button>
                        <button onClick={handleRedo} disabled={!future.length} className="p-1.5 hover:bg-white rounded-md shadow-sm transition-all text-slate-600 disabled:opacity-30"><Redo2 className="w-4 h-4" /></button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                     <div className="flex items-center bg-slate-100 rounded-lg p-1">
                        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-1 hover:bg-white rounded shadow-sm"><ChevronRight className="w-4 h-4" /></button>
                        <div className="px-4 font-bold text-slate-700 w-32 text-center select-none">
                            {new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(currentDate)}
                        </div>
                        <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-1 hover:bg-white rounded shadow-sm"><ChevronLeft className="w-4 h-4" /></button>
                     </div>
                     
                     <div className="relative group">
                         <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                         <input 
                            type="text" 
                            placeholder="بحث عن موظف..." 
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-100 focus:bg-white border border-transparent focus:border-blue-500 rounded-lg pr-9 pl-4 py-1.5 text-sm w-48 transition-all outline-none" 
                         />
                     </div>
                     
                     <div className="h-6 w-px bg-slate-200"></div>

                     {/* Export Actions */}
                     <button onClick={() => {
                         if (activeTab === 'EMPLOYEES') exportEmployees();
                         else if (activeTab === 'HOLIDAYS') exportHolidays();
                         else if (activeTab === 'PENALTIES') exportPenalties();
                         else exportCurrentTableData();
                     }} className="flex items-center gap-2 text-slate-600 hover:text-green-700 hover:bg-green-50 px-3 py-1.5 rounded-lg transition-colors font-bold text-sm">
                         <FileSpreadsheet className="w-4 h-4" />
                         تصدير
                     </button>
                     
                     {activeTab === 'ATTENDANCE' && (
                        <button onClick={handleOpenPrintMonthModal} className="flex items-center gap-2 text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors font-bold text-sm">
                            <Printer className="w-4 h-4" />
                            طباعة أجازات
                        </button>
                     )}
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex px-4 gap-6 overflow-x-auto">
                {[
                    { id: 'ATTENDANCE', label: 'سجل الحضور', icon: CheckSquare },
                    { id: 'SHIFTS', label: 'ورديات التطبيق', icon: Coffee },
                    { id: 'EMPLOYEES', label: 'الموظفين', icon: User },
                    { id: 'HOLIDAYS', label: 'الأعياد والمناسبات', icon: LayoutGrid },
                    { id: 'PENALTIES', label: 'الجزاءات', icon: AlertTriangle },
                ].map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => { setActiveTab(tab.id as any); setSelectedEmployee(null); }}
                        className={`flex items-center gap-2 py-3 border-b-2 font-bold transition-all whitespace-nowrap ${activeTab === tab.id && !selectedEmployee ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
                    >
                        <tab.icon className="w-4 h-4" />
                        {tab.label}
                    </button>
                ))}
            </div>
        </div>
      </header>

      {/* Main View Area */}
      {selectedEmployee ? renderEmployeeDetailView() : (
          <main className="flex-1 overflow-hidden flex flex-col relative">
              {activeTab === 'ATTENDANCE' && (
                  <>
                    {/* Attendance Toolbar */}
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                        <div className="flex gap-2">
                             <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="bg-white border border-slate-300 text-slate-700 text-sm rounded-lg p-1.5 outline-none font-bold">
                                 <option value="ALL">جميع القطاعات</option>
                                 <option value="الحركة">الحركة</option>
                                 <option value="مركبات">مركبات</option>
                                 <option value="عمال غسيل">عمال غسيل</option>
                                 <option value="جروسري">جروسري</option>
                                 <option value="فريش">فريش</option>
                                 <option value="اتوبيسات">اتوبيسات</option>
                                 <option value="MANAGERS">مشرفين ومديرين</option>
                             </select>
                             <div className="flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-3 py-1.5">
                                <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-slate-700">
                                    <input type="checkbox" checked={showSummary} onChange={(e) => setShowSummary(e.target.checked)} className="rounded text-blue-600 focus:ring-blue-500" />
                                    عرض الملخص
                                </label>
                             </div>
                        </div>
                        <div className="flex gap-2">
                            <label className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer text-sm font-bold text-slate-700">
                                <UploadCloud className="w-4 h-4 text-emerald-600" />
                                استيراد يومي
                                <input type="file" accept=".xlsx, .xls" onChange={handleImportDaily} className="hidden" />
                            </label>
                        </div>
                    </div>
                    {renderAttendanceView()}
                  </>
              )}
              {activeTab === 'SHIFTS' && renderShiftsView()}
              {activeTab === 'EMPLOYEES' && (
                  <>
                      <div className="absolute bottom-6 left-6 z-50">
                          <button onClick={openAddModal} className="bg-blue-600 text-white rounded-full p-4 shadow-lg hover:bg-blue-700 transition-transform hover:scale-105">
                              <Plus className="w-6 h-6" />
                          </button>
                      </div>
                      <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex justify-end">
                           <label className="flex items-center gap-2 px-3 py-1.5 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer text-sm font-bold text-slate-700">
                                <UploadCloud className="w-4 h-4 text-blue-600" />
                                استيراد موظفين
                                <input type="file" accept=".xlsx, .xls" onChange={handleImportEmployees} className="hidden" />
                            </label>
                      </div>
                      {renderEmployeesView()}
                  </>
              )}
              {activeTab === 'HOLIDAYS' && (
                  <>
                      {/* No toolbar needed for this view as per screenshot style */}
                      {renderHolidaysReportView()}
                  </>
              )}
              {activeTab === 'PENALTIES' && (
                  <div className="flex-1 overflow-auto p-6 bg-slate-100 flex flex-col gap-6">
                      {/* Add Penalty Form */}
                      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                          <h3 className="font-bold text-lg text-slate-800 mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-red-500" /> تسجيل جزاء جديد</h3>
                          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
                              <div className="md:col-span-2">
                                  <label className="block text-sm font-bold text-slate-500 mb-1">الموظف</label>
                                  <input 
                                    list="penalty-employees" 
                                    placeholder="ابحث بالاسم أو الكود..." 
                                    className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-red-500"
                                    value={pEmpId}
                                    onChange={(e) => setPEmpId(e.target.value)}
                                  />
                                  <datalist id="penalty-employees">
                                      {employees.map(e => (
                                          <option key={e.id} value={e.id}>{e.name} ({e.code})</option>
                                      ))}
                                  </datalist>
                              </div>
                              <div>
                                  <label className="block text-sm font-bold text-slate-500 mb-1">التاريخ</label>
                                  <input type="date" value={pDate} onChange={(e) => setPDate(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-red-500" />
                              </div>
                              <div>
                                  <label className="block text-sm font-bold text-slate-500 mb-1.5">القيمة (يوم)</label>
                                  <input type="number" step="0.5" placeholder="0.5" value={pAmount} onChange={(e) => setPAmount(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-red-500" />
                              </div>
                              <div>
                                  <button onClick={addPenalty} className="w-full bg-red-600 text-white font-bold py-2 rounded-lg hover:bg-red-700 transition-colors">تسجيل</button>
                              </div>
                          </div>
                          <div className="mt-4">
                              <label className="block text-sm font-bold text-slate-500 mb-1">سبب الجزاء</label>
                              <input type="text" placeholder="مثال: تأخير، إهمال، غياب بدون إذن..." value={pReason} onChange={(e) => setPReason(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-red-500" />
                          </div>
                      </div>

                      {/* Penalties List */}
                      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex-1">
                          <div className="p-4 border-b bg-slate-50"><h3 className="font-bold text-lg text-slate-800">سجل الجزاءات</h3></div>
                          <div className="overflow-auto max-h-[500px]">
                              <table className="w-full text-right">
                                  <thead className="bg-slate-100 text-slate-600 text-sm font-bold sticky top-0">
                                      <tr>
                                          <th className="p-3 border-b">التاريخ</th>
                                          <th className="p-3 border-b">الموظف</th>
                                          <th className="p-3 border-b">السبب</th>
                                          <th className="p-3 border-b">القيمة</th>
                                          <th className="p-3 border-b"></th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-sm">
                                      {Object.entries(penaltiesData).flatMap(([empId, records]) => 
                                          (records as PenaltyRecord[]).map(r => ({...r, empId}))
                                      ).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                                      .map((rec) => {
                                          const emp = employees.find(e => e.id === rec.empId);
                                          return (
                                              <tr key={rec.id} className="hover:bg-red-50/30">
                                                  <td className="p-3 font-mono text-slate-500">{rec.date}</td>
                                                  <td className="p-3 font-bold text-slate-800">{emp ? emp.name : 'موظف محذوف'}</td>
                                                  <td className="p-3 text-slate-600">{rec.reason}</td>
                                                  <td className="p-3 font-bold text-red-600">{rec.amount} يوم</td>
                                                  <td className="p-3 text-center">
                                                      <button onClick={() => removePenalty(rec.empId, rec.id)} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                                                  </td>
                                              </tr>
                                          );
                                      })}
                                  </tbody>
                              </table>
                          </div>
                      </div>
                  </div>
              )}
          </main>
      )}

      {/* Employee Modal */}
      {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
                 <div className="p-6 border-b flex justify-between items-center sticky top-0 bg-white z-10">
                     <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                         {modalMode === 'ADD' ? <Plus className="w-6 h-6 text-blue-600" /> : <Edit className="w-6 h-6 text-blue-600" />}
                         {modalMode === 'ADD' ? 'إضافة موظف جديد' : 'تعديل بيانات الموظف'}
                     </h2>
                     <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-6 h-6 text-slate-500" /></button>
                 </div>
                 
                 <div className="p-6 space-y-6">
                     <div className="flex justify-center">
                         <div className="relative group w-32 h-32">
                             <div className="w-32 h-32 rounded-full bg-slate-100 border-4 border-white shadow-lg overflow-hidden flex items-center justify-center">
                                 {form.photoUrl ? <img src={form.photoUrl} alt="Preview" className="w-full h-full object-cover" /> : <User className="w-12 h-12 text-slate-300" />}
                             </div>
                             <label className="absolute bottom-0 right-0 bg-blue-600 text-white p-2 rounded-full shadow-lg cursor-pointer hover:bg-blue-700 transition-colors">
                                 <Camera className="w-4 h-4" />
                                 <input type="file" accept="image/*" onChange={handlePhotoSelect} className="hidden" />
                             </label>
                         </div>
                     </div>

                     <div className="grid grid-cols-2 gap-5">
                         <div className="col-span-2">
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">الاسم رباعي</label>
                             <input type="text" value={form.name || ''} onChange={(e) => setForm({...form, name: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" placeholder="الاسم..." />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">الكود الوظيفي</label>
                             <input type="text" value={form.code || ''} onChange={(e) => setForm({...form, code: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono" placeholder="100..." />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">الرصيد السنوي</label>
                             <input type="number" value={form.annualBalance || ''} onChange={(e) => setForm({...form, annualBalance: parseInt(e.target.value)})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono" />
                         </div>
                     </div>

                     <div className="grid grid-cols-2 gap-5">
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">الوظيفة</label>
                             <input type="text" value={form.jobTitle || ''} onChange={(e) => setForm({...form, jobTitle: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" placeholder="سائق..." />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">القطاع</label>
                             <select value={form.category || 'الحركة'} onChange={(e) => setForm({...form, category: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all">
                                <option value="الحركة">الحركة</option>
                                <option value="مركبات">مركبات</option>
                                <option value="عمال غسيل">عمال غسيل</option>
                                <option value="جروسري">جروسري</option>
                                <option value="فريش">فريش</option>
                                <option value="اتوبيسات">اتوبيسات</option>
                             </select>
                         </div>
                     </div>

                     <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200">
                         <label className="block text-xs font-bold text-slate-500 mb-2 mr-1">حالة الموظف</label>
                         <div className="flex gap-2">
                            <button 
                                onClick={() => setForm({...form, status: 'Active'})} 
                                className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${form.status === 'Active' || !form.status ? 'bg-emerald-600 text-white shadow-md' : 'bg-white text-slate-500 border hover:bg-slate-50'}`}
                            >
                                <UserCheck className="w-4 h-4" /> على رأس العمل
                            </button>
                            <button 
                                onClick={() => setForm({...form, status: 'Retired'})} 
                                className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${form.status === 'Retired' ? 'bg-orange-500 text-white shadow-md' : 'bg-white text-slate-500 border hover:bg-slate-50'}`}
                            >
                                <Clock className="w-4 h-4" /> معاش
                            </button>
                            <button 
                                onClick={() => setForm({...form, status: 'Quit'})} 
                                className={`flex-1 py-2 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${form.status === 'Quit' ? 'bg-red-600 text-white shadow-md' : 'bg-white text-slate-500 border hover:bg-slate-50'}`}
                            >
                                <UserMinus className="w-4 h-4" /> استقالة
                            </button>
                         </div>
                     </div>

                     <div className="grid grid-cols-2 gap-5">
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">رقم الهاتف 1</label>
                             <input type="text" value={form.phoneNumber || ''} onChange={(e) => setForm({...form, phoneNumber: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono" placeholder="01..." />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">رقم الهاتف 2</label>
                             <input type="text" value={form.phoneNumber2 || ''} onChange={(e) => setForm({...form, phoneNumber2: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-mono" placeholder="01..." />
                         </div>
                     </div>

                     <div className="grid grid-cols-2 gap-5">
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">تاريخ التعيين</label>
                             <input type="date" value={form.hireDate || ''} onChange={(e) => setForm({...form, hireDate: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
                         </div>
                         <div>
                             <label className="block text-xs font-bold text-slate-500 mb-1.5 mr-1">تاريخ الميلاد</label>
                             <input type="date" value={form.birthDate || ''} onChange={(e) => setForm({...form, birthDate: e.target.value})} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 font-bold text-slate-800 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all" />
                         </div>
                     </div>
                 </div>

                 <div className="p-6 border-t bg-slate-50 flex justify-end gap-3 sticky bottom-0 z-10">
                     <button onClick={() => setIsModalOpen(false)} className="px-6 py-3 rounded-xl text-slate-500 font-bold hover:bg-slate-200 transition-colors">إلغاء</button>
                     {modalMode === 'EDIT' && (
                         <button onClick={handleDeleteEmployee} className="px-6 py-3 rounded-xl text-red-600 font-bold hover:bg-red-50 transition-colors border border-transparent hover:border-red-200">حذف الموظف</button>
                     )}
                     <button onClick={handleSaveEmployee} className="px-8 py-3 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 transition-all flex items-center gap-2">
                         <Save className="w-5 h-5" />
                         حفظ البيانات
                     </button>
                 </div>
              </div>
          </div>
      )}

      {/* Print Month Modal */}
      {isPrintMonthModalOpen && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                   <div className="p-5 border-b flex justify-between items-center bg-slate-50">
                       <h3 className="font-bold text-lg text-slate-800 flex items-center gap-2"><Printer className="w-5 h-5 text-indigo-600" /> طباعة الأجازات الشهرية</h3>
                       <button onClick={() => setIsPrintMonthModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
                   </div>
                   <div className="p-5 max-h-[60vh] overflow-y-auto">
                        <p className="text-sm text-slate-500 mb-4">اختر الأيام التي تريد طباعة نماذج الأجازات لها (سنوي / بدل عيد):</p>
                        <div className="space-y-2">
                            {printableDates.length === 0 && <p className="text-center text-slate-400 py-4">لا توجد أجازات مسجلة في هذا الشهر</p>}
                            {printableDates.map((d) => (
                                <label key={d.dateKey} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors">
                                    <div className="flex items-center gap-3">
                                        <input 
                                            type="checkbox" 
                                            checked={selectedPrintDates.includes(d.dateKey)} 
                                            onChange={() => togglePrintDate(d.dateKey)}
                                            className="w-5 h-5 rounded text-indigo-600 focus:ring-indigo-500" 
                                        />
                                        <div>
                                            <div className="font-bold text-slate-800">{d.label}</div>
                                            <div className="text-xs text-slate-400">{d.dateKey}</div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold bg-slate-200 text-slate-600 px-2 py-1 rounded-md">{d.count} موظف</span>
                                        {d.type === 'annual' && <span className="w-2 h-2 rounded-full bg-yellow-500"></span>}
                                        {d.type === 'holiday' && <span className="w-2 h-2 rounded-full bg-indigo-500"></span>}
                                        {d.type === 'mixed' && <div className="flex gap-0.5"><span className="w-2 h-2 rounded-full bg-yellow-500"></span><span className="w-2 h-2 rounded-full bg-indigo-500"></span></div>}
                                    </div>
                                </label>
                            ))}
                        </div>
                   </div>
                   <div className="p-4 border-t bg-slate-50 flex justify-end gap-3">
                       <button onClick={() => setIsPrintMonthModalOpen(false)} className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-200 rounded-lg">إلغاء</button>
                       <button onClick={handleConfirmPrintMonth} disabled={selectedPrintDates.length === 0} className="px-6 py-2 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                           طباعة المحدد ({selectedPrintDates.length})
                       </button>
                   </div>
              </div>
          </div>
      )}

      {/* Leave Request Form Modal (Printable) */}
      {leaveModalData && (
          <LeaveRequestForm 
            employee={leaveModalData.emp}
            targetDate={leaveModalData.date}
            attendanceData={attendanceData}
            holidays={holidays}
            bulkList={leaveModalData.bulkList}
            onClose={() => setLeaveModalData(null)}
          />
      )}
    </div>
  );
};

export default AttendanceApp;
