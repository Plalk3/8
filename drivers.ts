import { ATTENDANCE_EMPLOYEES } from './attendanceData';

// Derive driver names dynamically from the centralized employee list
// Filter by relevant categories if needed, or take all
export const DRIVER_NAMES = ATTENDANCE_EMPLOYEES
    .map(e => e.name)
    .sort((a, b) => a.localeCompare(b, 'ar'));
