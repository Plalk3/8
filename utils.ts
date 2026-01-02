import { Transaction, BalanceStatus, Expenses } from './types';

export const calculateTransaction = (
  base: Omit<Transaction, 'id' | 'totalExpenses' | 'netBalance' | 'status' | 'cumulativeBalance'> & { id?: string }
): Transaction => {
  const { custodyAmount, expenses, cashRepayment } = base;
  const totalExpenses = 
    (Number(expenses.maintenance) || 0) +
    (Number(expenses.trafficFines) || 0) +
    (Number(expenses.tips) || 0) +
    (Number(expenses.fuel) || 0) +
    (Number(expenses.scale) || 0) +
    (Number(expenses.roadTolls) || 0);

  const netBalance = (totalExpenses + (Number(cashRepayment) || 0)) - custodyAmount; 

  let status: BalanceStatus = BalanceStatus.BALANCED;
  if (netBalance > 0) status = BalanceStatus.CREDIT;
  if (netBalance < 0) status = BalanceStatus.DEBIT;

  return {
    ...base,
    id: base.id || Date.now().toString(36) + Math.random().toString(36).substr(2),
    totalExpenses,
    netBalance,
    status
  };
};

export const calculateCumulativeBalances = (transactions: Transaction[]): Transaction[] => {
  const sorted = [...transactions].sort((a, b) => {
    const d1 = new Date(a.date).getTime();
    const d2 = new Date(b.date).getTime();
    return d1 - d2;
  });

  const driverBalances: Record<string, number> = {};

  return sorted.map(t => {
    const driverKey = t.driverName.trim();
    const currentRunning = (driverBalances[driverKey] || 0) + t.netBalance;
    driverBalances[driverKey] = currentRunning;
    return { ...t, cumulativeBalance: currentRunning };
  });
};

export const toArabicNumerals = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null || num === '') return '';
  const str = num.toString();
  return str.replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[parseInt(d)]);
};

export const formatCurrency = (amount: number) => {
  const val = new Intl.NumberFormat('en-US', {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(amount));
  return toArabicNumerals(val);
};

export const formatDate = (dateStr: string | Date | undefined | null) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  const pad = (n: number) => n < 10 ? '0' + n : n;
  const month = toArabicNumerals(pad(d.getMonth() + 1));
  const day = toArabicNumerals(pad(d.getDate()));
  return `${day}/${month}`;
};

export const parseShortDate = (val: string): string | null => {
   const cleanVal = val.replace(/[٠-٩]/g, d => "0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)]);
   const normalized = cleanVal.replace(/[-.]/g, '/');
   const parts = normalized.split('/');
   if (parts.length >= 2) {
      const d = parseInt(parts[0]);
      const m = parseInt(parts[1]);
      let y = new Date().getFullYear();
      
      if (parts.length >= 3) {
          const yPart = parseInt(parts[2]);
          if (!isNaN(yPart)) {
              // Handle 2-digit years
              y = yPart < 100 ? (yPart > 40 ? 1900 + yPart : 2000 + yPart) : yPart;
          }
      }

      if (!isNaN(d) && !isNaN(m) && d > 0 && d <= 31 && m > 0 && m <= 12) {
         return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      }
   }
   return null;
};

export const getArabicDayName = (dateStr: string | Date): string => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  return days[d.getDay()] || '';
};

export const evaluateMathExpression = (val: string | number): number => {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const strVal = String(val).replace(/[^0-9+.]/g, '');
  if (!strVal) return 0;
  try {
    return strVal.split('+').reduce((acc, curr) => acc + (parseFloat(curr) || 0), 0);
  } catch {
    return 0;
  }
};

export const getColumnValue = (t: Transaction, key: string): string => {
  switch (key) {
    case 'day': return getArabicDayName(t.date);
    case 'date': return formatDate(t.date);
    case 'vehicleNumber': return String(t.vehicleNumber || '');
    case 'driverName': return t.driverName || '';
    case 'supervisor': return t.supervisor || '';
    case 'branchesCount': return String(t.branchesCount || 0);
    case 'route': return t.route || '';
    case 'custodyAmount': return String(t.custodyAmount || 0);
    case 'roadTolls': return String(t.expenses?.roadTolls || 0);
    case 'scale': return String(t.expenses?.scale || 0);
    case 'fuel': return String(t.expenses?.fuel || 0);
    case 'tips': return String(t.expenses?.tips || 0);
    case 'trafficFines': return String(t.expenses?.trafficFines || 0);
    case 'maintenance': return String(t.expenses?.maintenance || 0);
    case 'totalExpenses': return String(t.totalExpenses || 0);
    case 'cashRepayment': return String(t.cashRepayment || 0);
    case 'settlementDate': return t.settlementDate ? formatDate(t.settlementDate) : '';
    case 'status': return t.status || '';
    default: return '';
  }
};