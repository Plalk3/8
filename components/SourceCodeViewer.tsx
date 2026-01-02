
import React, { useState } from 'react';
import { X, Copy, Check, FileCode } from 'lucide-react';

// FULL PROJECT SOURCE CODE
const FILE_CONTENTS: Record<string, string> = {
  'package.json': `{
  "name": "abu-omar-ledger",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "lucide-react": "^0.344.0",
    "xlsx": "https://cdn.sheetjs.com/xlsx-0.20.1/xlsx-0.20.1.tgz"
  },
  "devDependencies": {
    "@types/react": "^18.2.64",
    "@types/react-dom": "^18.2.21",
    "@vitejs/plugin-react": "^4.2.1",
    "typescript": "^5.4.2",
    "vite": "^5.1.5",
    "vite-plugin-pwa": "^0.19.2"
  }
}`,
  'vite.config.ts': `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon.png', 'masked-icon.svg'],
      manifest: {
        name: 'نظام أبو عمر المتكامل',
        short_name: 'أبو عمر',
        description: 'نظام إدارة العهد وحضور وانصراف السائقين',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          {
            src: 'pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
});`,
  'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": false,
    "noUnusedParameters": false,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["**/*.ts", "**/*.tsx"],
  "exclude": ["node_modules"]
}`,
  'index.html': `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <title>أبو عمر - النظام المتكامل</title>
  <base href="/">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <meta name="theme-color" content="#ffffff">
  <meta name="description" content="نظام شامل لإدارة العهد (Ohda) وحضور السائقين (Tamam).">
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap" rel="stylesheet">
  <style>
    body { font-family: 'Cairo', sans-serif; }
    @media print {
      @page { size: landscape; margin: 5mm; }
      body { background: white; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .no-print, header button, header input, header select, .filter-container, .fixed, .sticky-top-0, .z-50, .shadow-xl, .shadow-md, .shadow-sm { display: none !important; }
      .overflow-auto, .overflow-hidden, .h-screen, .max-h-\[90vh\] { height: auto !important; overflow: visible !important; max-height: none !important; }
      table { width: 100% !important; border-collapse: collapse !important; font-size: 10px !important; }
      th, td { border: 1px solid #000 !important; padding: 4px !important; color: #000 !important; }
      thead { display: table-header-group; }
      tr { break-inside: avoid; }
      .bg-slate-800, .bg-indigo-900, .bg-blue-600 { background: #eee !important; color: #000 !important; }
      .text-white { color: #000 !important; }
    }
  </style>
</head>
<body class="bg-gray-50 text-slate-800">
  <div id="root"></div>
  <script type="module" src="/index.tsx"></script>
</body>
</html>`,
  'index.tsx': `import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);`,
  'App.tsx': `import React, { useState, useEffect } from 'react';
import LedgerApp from './LedgerApp';
import AttendanceApp from './AttendanceApp';
import Launcher from './components/Launcher';

type AppMode = 'launcher' | 'ledger' | 'attendance';

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(() => {
    return (localStorage.getItem('app_mode') as AppMode) || 'launcher';
  });

  useEffect(() => {
    localStorage.setItem('app_mode', mode);
  }, [mode]);

  const renderContent = () => {
    switch (mode) {
      case 'ledger':
        return <LedgerApp onBack={() => setMode('launcher')} />;
      case 'attendance':
        return <AttendanceApp onBack={() => setMode('launcher')} />;
      default:
        return <Launcher onSelectLedger={() => setMode('ledger')} onSelectAttendance={() => setMode('attendance')} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans" dir="rtl">
      {renderContent()}
    </div>
  );
};

export default App;`,
  'types.ts': `export interface Expenses {
  maintenance: number;
  trafficFines: number;
  tips: number;
  fuel: number;
  scale: number;
  roadTolls: number;
}

export interface Transaction {
  id: string;
  date: string;
  driverName: string;
  vehicleNumber: string;
  supervisor: string;
  branchesCount: number;
  route: string;
  custodyAmount: number;
  cashRepayment: number;
  settlementDate?: string;
  expenses: Expenses;
  totalExpenses: number;
  netBalance: number;
  cumulativeBalance?: number;
  status: 'CREDIT' | 'DEBIT' | 'BALANCED';
  notes?: string;
}

export enum BalanceStatus {
  CREDIT = 'CREDIT',
  DEBIT = 'DEBIT',
  BALANCED = 'BALANCED'
}

export const EXCEL_HEADERS = [
  "اليوم", "التاريخ", "اسم السائق", "رقم السيارة", "المشرف", "عدد الفروع", "خط السير",
  "العهدة", "كارتة طريق", "ميزان", "سولار", "اكرامية", "مصالحة مرورية", "صيانة",
  "اجمالي المصاريف", "نقدي (توريد)", "تاريخ التسوية", "صافي الحساب", "إجمالي الرصيد (تراكمي)", "ملاحظات"
];`,
  'utils.ts': `import { Transaction, BalanceStatus, Expenses } from './types';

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
  return \`\${day}/\${month}\`;
};

export const parseShortDate = (val: string): string | null => {
   const cleanVal = val.replace(/[٠-٩]/g, d => "0123456789"["٠١٢٣٤٥٦٧٨٩".indexOf(d)]);
   const normalized = cleanVal.replace(/[-.]/g, '/');
   const parts = normalized.split('/');
   if (parts.length >= 2) {
      const d = parseInt(parts[0]);
      const m = parseInt(parts[1]);
      const y = new Date().getFullYear();
      if (!isNaN(d) && !isNaN(m) && d > 0 && d <= 31 && m > 0 && m <= 12) {
         return \`\${y}-\${String(m).padStart(2, '0')}-\${String(d).padStart(2, '0')}\`;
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
};`,
  'attendanceData.ts': `export type AttendanceStatus = 
  | 'work' | 'work_shift' | 'mission_saidi' | 'mission_aswan1' | 'mission_aswan2' | 'mission_saidi_institutions' 
  | 'mission_canal_institutions' | 'mission_delta_institutions' | 'rest_allowance' | 'shift_allowance' 
  | 'holiday_allowance' | 'annual' | 'sick' | 'injury' | 'absent' | 'absent_with_perm' | 'penalty' | 'rest' | 'empty';

export interface Employee {
  id: string;
  name: string;
  code: string;
  jobTitle: string;
  category: string;
  annualBalance: number;
  phoneNumber?: string;
  phoneNumber2?: string;
  hireDate?: string;
  birthDate?: string;
  photoUrl?: string;
  status?: 'Active' | 'Quit' | 'Retired';
}

export interface StatusOption {
  value: AttendanceStatus;
  label: string;
  colorClass: string;
}

export const STATUS_OPTIONS: StatusOption[] = [
  { value: 'empty', label: 'فارغ (يدوي)', colorClass: 'bg-transparent text-slate-300 hover:bg-slate-100/50' },
  { value: 'work', label: 'منتظم', colorClass: 'bg-white text-slate-800 border-slate-200' },
  { value: 'work_shift', label: 'شغل تطبيق', colorClass: 'bg-purple-600 text-white border-purple-700' },
  { value: 'mission_saidi', label: 'مأمورية الصعيد', colorClass: 'bg-green-600 text-white border-green-700' },
  { value: 'mission_aswan1', label: 'مأمورية أسوان 1', colorClass: 'bg-green-700 text-white border-green-800' },
  { value: 'mission_aswan2', label: 'مأمورية أسوان 2', colorClass: 'bg-emerald-600 text-white border-emerald-700' },
  { value: 'mission_saidi_institutions', label: 'مامورية موسسات الصعيد', colorClass: 'bg-teal-600 text-white border-teal-700' },
  { value: 'mission_canal_institutions', label: 'مامورية موسسات القنال', colorClass: 'bg-cyan-600 text-white border-cyan-700' },
  { value: 'mission_delta_institutions', label: 'مامورية موسسات الدلتا', colorClass: 'bg-sky-600 text-white border-sky-700' },
  { value: 'rest_allowance', label: 'بدل راحة (أجازة)', colorClass: 'bg-blue-500 text-white border-blue-600' },
  { value: 'shift_allowance', label: 'بدل تطبيق (أجازة)', colorClass: 'bg-blue-700 text-white border-blue-800' },
  { value: 'holiday_allowance', label: 'بدل عيد', colorClass: 'bg-indigo-600 text-white border-indigo-700' },
  { value: 'annual', label: 'سنوي', colorClass: 'bg-yellow-400 text-yellow-900 border-yellow-500' },
  { value: 'sick', label: 'مرضي', colorClass: 'bg-gray-900 text-white border-black' },
  { value: 'injury', label: 'اصابة عمل', colorClass: 'bg-rose-900 text-white border-black' },
  { value: 'absent', label: 'غياب', colorClass: 'bg-red-600 text-white border-red-700' },
  { value: 'absent_with_perm', label: 'غياب باذن', colorClass: 'bg-orange-500 text-white border-orange-600' },
  { value: 'penalty', label: 'جزاء', colorClass: 'bg-red-800 text-white border-red-900' },
  { value: 'rest', label: 'راحة', colorClass: 'bg-gray-200 text-gray-600 border-gray-300' },
];

export const HOLIDAYS_2026 = [
  { date: '2026-01-07', name: 'عيد الميلاد المجيد' },
  { date: '2026-01-25', name: 'عيد الشرطة وثورة يناير' },
  { date: '2026-03-20', name: 'عيد الفطر المبارك (1)' },
  { date: '2026-03-21', name: 'عيد الفطر المبارك (2)' },
  { date: '2026-03-22', name: 'عيد الفطر المبارك (3)' },
  { date: '2026-04-13', name: 'شم النسيم' },
  { date: '2026-04-25', name: 'عيد تحرير سيناء' },
  { date: '2026-05-01', name: 'عيد العمال' },
  { date: '2026-05-26', name: 'وقفة عرفات' },
  { date: '2026-05-27', name: 'عيد الأضحى (1)' },
  { date: '2026-05-28', name: 'عيد الأضحى (2)' },
  { date: '2026-05-29', name: 'عيد الأضحى (3)' },
  { date: '2026-06-17', name: 'رأس السنة الهجرية' },
  { date: '2026-06-30', name: 'ثورة 30 يونيو' },
  { date: '2026-07-23', name: 'ثورة 23 يوليو' },
  { date: '2026-08-26', name: 'المولد النبوي' },
  { date: '2026-10-06', name: 'عيد القوات المسلحة' },
];

export const ATTENDANCE_EMPLOYEES: Employee[] = [
  { id: '10002066', name: 'رمضان علي عيد ابودبيكي ..', code: '10002066', jobTitle: 'مدير &مشرف عام الحركه', category: 'الحركة', annualBalance: 30, hireDate: '2000-01-16', birthDate: '1977-01-06' },
  { id: '10010198', name: 'سيد محمد سيد', code: '10010198', jobTitle: 'مشرف حركه سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2007-08-29', birthDate: '1970-07-06' },
  { id: '10038494', name: 'اشرف محمد منشى محمد', code: '10038494', jobTitle: 'مشرف حركه سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2018-05-02', birthDate: '1984-06-09' },
  { id: '10011448', name: 'ابراهيم شوقى احمد', code: '10011448', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2007-12-05', birthDate: '1977-10-28' },
  { id: '10020431', name: 'علي عيد محمد علي', code: '10020431', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2010-03-18', birthDate: '1982-07-09', phoneNumber: '01275589142' },
  { id: '10022831', name: 'احمد محمد احمد ياسين', code: '10022831', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2010-08-12', birthDate: '1974-12-02' },
  { id: '10024393', name: 'محمد سالم مصطفي سليمان', code: '10024393', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2010-11-04', birthDate: '1978-06-06', phoneNumber: '01014289898' },
  { id: '10028962', name: 'محمدعبده جمعة هريدى', code: '10028962', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2011-12-20', birthDate: '1973-01-02' },
  { id: '10029508', name: 'ايهاب سعيد سليمان بسيوني', code: '10029508', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2012-02-29', birthDate: '1973-09-27', phoneNumber: '01208239390' },
  { id: '10034910', name: 'محمد صدقى محمد مصطفي', code: '10034910', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2015-02-09', birthDate: '1980-07-30' },
  { id: '10036271', name: 'محمد فؤاد محمد محمود', code: '10036271', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2016-06-01', birthDate: '1982-06-05', phoneNumber: '01286861490' },
  { id: '10037760', name: 'مرعى موسى حجازى محمد', code: '10037760', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2017-06-05', birthDate: '1989-03-13' },
  { id: '10038077', name: 'يونس احمد عوض الله فرغل', code: '10038077', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2017-11-01', birthDate: '1967-12-14', phoneNumber: '01276227712' },
  { id: '10038085', name: 'ايمن محمد ابراهيم ابراهيم', code: '10038085', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2017-11-01', birthDate: '1976-04-27' },
  { id: '10038129', name: 'تامر محمد احمد عبد الحافظ', code: '10038129', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2017-12-01', birthDate: '1985-04-27', phoneNumber: '01278822581' },
  { id: '10038489', name: 'كمال محمد حسن محمد', code: '10038489', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2018-05-02', birthDate: '1989-02-27', phoneNumber: '01278711199' },
  { id: '10039316', name: 'محمد سيد مصطفي سيد هنداوى', code: '10039316', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2018-11-01', birthDate: '1975-07-14', phoneNumber: '01204759422' },
  { id: '10040372', name: 'اسامة سعد عبد السلام فرج', code: '10040372', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 30, hireDate: '2019-06-01', birthDate: '1974-05-08' },
  { id: '10041050', name: 'هانى عثمان حسن محمد', code: '10041050', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 21, hireDate: '2020-02-01', birthDate: '1985-09-15', phoneNumber: '01202839196' },
  { id: '10041411', name: 'جمال عبد البديع محمد الفقي', code: '10041411', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2020-07-13', birthDate: '1980-10-07', phoneNumber: '01204154627' },
  { id: '10045494', name: 'مصطفي ربيع حسين', code: '10045494', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2024-06-02', birthDate: '1987-08-03', phoneNumber: '01114896345' },
  { id: '10045689', name: 'محمد صالح محمد عبدالله المجرحي', code: '10045689', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2024-07-15', birthDate: '1979-11-09', phoneNumber: '01032510790' },
  { id: '10045963', name: 'ابراهيم عبد العال طبليبة صميدة', code: '10045963', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2024-10-10', birthDate: '1993-02-19', phoneNumber: '01070532375' },
  { id: '10046146', name: 'عبد العظيم احمد عبد العظيم', code: '10046146', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2024-12-08', birthDate: '1984-05-28' },
  { id: '10046389', name: 'محمد محمود طه عبود', code: '10046389', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2025-04-09', birthDate: '1986-05-22' },
  { id: '10046828', name: 'مصطفى رزق سالم نصار', code: '10046828', jobTitle: 'سائق جروسرى', category: 'جروسري', annualBalance: 21, hireDate: '2025-09-15', birthDate: '1979-12-02', phoneNumber: '01004295019' },
  { id: '10006517', name: 'خالد محمد شحاتة عبد الرازق', code: '10006517', jobTitle: 'مشرف اتوبيسات', category: 'اتوبيسات', annualBalance: 30, hireDate: '2006-08-27', birthDate: '1967-05-23' },
  { id: '10010056', name: 'احمد محمد فؤاد محمد', code: '10010056', jobTitle: 'مشرف حركة سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2007-08-19', birthDate: '1969-08-10' },
  { id: '10001861', name: 'رافت عبدالرؤوف مرسى', code: '10001861', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2001-10-01', birthDate: '1966-04-09', phoneNumber: '01275088022' },
  { id: '10002103', name: 'محمد احمد السيد ابوالعلا', code: '10002103', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '1999-11-30', birthDate: '1969-03-26' },
  { id: '10005985', name: 'مجدي حامد حسن محمود', code: '10005985', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2006-06-27', birthDate: '1975-08-31', phoneNumber: '01289095401' },
  { id: '10008126', name: 'احمد ابو سريع قطب عطا الله', code: '10008126', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2007-04-03', birthDate: '1967-09-10' },
  { id: '10015461', name: 'محمد اسماعيل فهمي', code: '10015461', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2008-10-21', birthDate: '1967-05-08' },
  { id: '10037053', name: 'عبدالمنعم رمضان عبدالمنعم', code: '10037053', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2016-11-10', birthDate: '1974-07-22' },
  { id: '10045220', name: 'محمد ناصر عبد الحميد عطية', code: '10045220', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 21, hireDate: '2024-03-17', birthDate: '1997-05-08', phoneNumber: '011101025047' }, 
  { id: '10045593', name: 'وليد فاروق حسين البرلس', code: '10045593', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 30, hireDate: '2024-06-01', birthDate: '1978-02-22', phoneNumber: '01144642909' },
  { id: '10045898', name: 'محمود مصطفي عبد العال قطب', code: '10045898', jobTitle: 'سائق اتوبيس', category: 'اتوبيسات', annualBalance: 21, hireDate: '2024-09-11', birthDate: '1977-05-22', phoneNumber: '01012792880' },
  { id: '10002102', name: 'محمود علي عبدالمعطي عبد الهادي', code: '10002102', jobTitle: 'مشرف حركه سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2000-05-25', birthDate: '1968-07-14', phoneNumber: '01211142001' },
  { id: '10024247', name: 'حمادة محمد عبد الجليل علي', code: '10024247', jobTitle: 'مشرف حركه سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2010-10-26', birthDate: '1983-02-20' },
  { id: '10031469', name: 'محمود محمد محي خلف الله', code: '10031469', jobTitle: 'مشرف حركه سيارات', category: 'الحركة', annualBalance: 30, hireDate: '2012-11-12', birthDate: '1988-01-14' },
  { id: '10002108', name: 'ماهر احمد رمضان رجب', code: '10002108', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2000-12-14', birthDate: '1966-09-25' },
  { id: '10002822', name: 'احمد علي ابراهيم الهواري', code: '10002822', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2003-06-06', birthDate: '1969-10-18' },
  { id: '10003448', name: 'ياسر كرم محمود ابراهيم', code: '10003448', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2004-04-19', birthDate: '1976-05-27' },
  { id: '10010468', name: 'فاروق نبيل فاروق', code: '10010468', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2007-10-05', birthDate: '1982-11-16' },
  { id: '10011736', name: 'عبد الرحمن عثمان محمود علي', code: '10011736', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2008-01-22', birthDate: '1972-01-01' },
  { id: '10023498', name: 'ناصر نصر ابو طالب حسين', code: '10023498', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2010-09-16', birthDate: '1970-05-10' },
  { id: '10023999', name: 'محمد مصطفي عبد الله ابراهيم', code: '10023999', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2010-10-17', birthDate: '1970-03-10' },
  { id: '10027049', name: 'عيد حسان قرني علي', code: '10027049', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2011-04-17', birthDate: '1982-01-29' },
  { id: '10027100', name: 'زكي احمد محمد زكي', code: '10027100', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2011-04-28', birthDate: '1975-08-10' },
  { id: '10029652', name: 'عبد ابو هواش عبد الجليل عبد السلام', code: '10029652', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2012-04-10', birthDate: '1970-01-08' },
  { id: '10031363', name: 'شرقاوي شعبان محمود ابراهيم', code: '10031363', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2012-10-22', birthDate: '1989-05-01' },
  { id: '10033076', name: 'عادل محمد رشاد محمد .', code: '10033076', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2013-07-11', birthDate: '1976-12-09', phoneNumber: '01281453333' },
  { id: '10033578', name: 'مصطفى عبد المبديء احمد', code: '10033578', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2013-10-01', birthDate: '1969-12-30' },
  { id: '10038200', name: 'هشام محمد رشاد محمد صالح', code: '10038200', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2018-02-05', birthDate: '1985-08-08', phoneNumber: '01275319589' },
  { id: '10039748', name: 'ايهاب قرني عبد الحميد عبد الرحمن', code: '10039748', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2019-02-01', birthDate: '1978-09-19', phoneNumber: '01204194046' },
  { id: '10040640', name: 'محمود ربيع محمد محمد', code: '10040640', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2019-08-01', birthDate: '1987-09-01' },
  { id: '10041517', name: 'يسرى ابراهيم ابراهيم يسرى', code: '10041517', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2020-08-09', birthDate: '1983-07-28' },
  { id: '10041685', name: 'مصطفى ابو المجد ابراهيم محمد', code: '10041685', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2020-09-08', birthDate: '1967-06-30', phoneNumber: '01283324605' },
  { id: '10042240', name: 'احمد رشدى رشيدى محمد', code: '10042240', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2021-02-08', birthDate: '1985-05-15', phoneNumber: '01275011154' },
  { id: '10042286', name: 'احمد خلف احمد عبد الرحمن', code: '10042286', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2021-02-11', birthDate: '1970-10-08', phoneNumber: '01212067253' },
  { id: '10043238', name: 'محمود ابراهيم حسين خليفة', code: '10043238', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2022-06-01', birthDate: '1995-08-19', phoneNumber: '01222238813' },
  { id: '10043360', name: 'مصعب عيد بدر السيد', code: '10043360', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2022-07-20', birthDate: '1993-08-07', phoneNumber: '01282157519' },
  { id: '10044104', name: 'محمود اسماعيل صادق هاشم', code: '10044104', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2023-02-01', birthDate: '1994-07-15', phoneNumber: '01127698180' },
  { id: '10044544', name: 'بلال محمد شاكر عبد الجابر', code: '10044544', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2023-09-13', birthDate: '1983-02-16' },
  { id: '10045758', name: 'عمرو عادل فاروق عبد المقصود', code: '10045758', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2024-08-01', birthDate: '1997-01-01', phoneNumber: '01125307756' },
  { id: '10045760', name: 'عادل احمد عبدالرحيم محمود', code: '10045760', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 30, hireDate: '2024-08-04', birthDate: '1979-02-05', phoneNumber: '01144277077' },
  { id: '10046813', name: 'رجب مصطفى حسين مصطفى', code: '10046813', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2025-09-09', birthDate: '1989-03-05', phoneNumber: '01068054011' },
  { id: '10046829', name: 'رجب محمد ديب خميس', code: '10046829', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2025-09-16', birthDate: '1973-12-12', phoneNumber: '01001805901' },
  { id: '10046887', name: 'محمد عبد الله فتحي محمد احمد', code: '10046887', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2025-10-06', birthDate: '1989-11-01', phoneNumber: '01155483609', phoneNumber2: '01210705116' },
  { id: '10046938', name: 'رضا ابراهيم السيد حموده', code: '10046938', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2025-11-04', birthDate: '1993-11-27', phoneNumber: '01013000781' },
  { id: '10046953', name: 'ابراهيم سيد اسعد معوض', code: '10046953', jobTitle: 'سائق فريش', category: 'فريش', annualBalance: 21, hireDate: '2025-11-05', birthDate: '1976-02-09', phoneNumber: '01145422060', phoneNumber2: '01120218940' },
  { id: '10003601', name: 'عيد رشاد لملوم محمد', code: '10003601', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 30, hireDate: '2004-05-24', birthDate: '1973-08-03', phoneNumber: '01146552775' },
  { id: '10013900', name: 'رجب محمد محمد طرفية', code: '10013900', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 30, hireDate: '2008-06-26', birthDate: '1977-12-11', phoneNumber: '00111773698', phoneNumber2: '01277879429' },
  { id: '10015678', name: 'شريف عبد الحميد عبد الجواد', code: '10015678', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 30, hireDate: '2008-11-05', birthDate: '1976-03-03', phoneNumber: '01224936898' },
  { id: '10018577', name: 'جابر عيسى محمد احمد', code: '10018577', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 30, hireDate: '2009-11-04', birthDate: '1981-03-21', phoneNumber: '01155323911' },
  { id: '10042565', name: 'ممدوح خالد راشد ابراهيم', code: '10042565', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 21, hireDate: '2021-06-01', birthDate: '1997-06-10', phoneNumber: '01211038586' },
  { id: '10041098', name: 'علي محمد محمد ابراهيم', code: '10041098', jobTitle: 'عامل غسيل سيارات', category: 'عمال غسيل', annualBalance: 21, hireDate: '2020-03-01', birthDate: '1986-06-06' }
];`
};

export const SourceCodeViewer: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [copied, setCopied] = useState(false);

  const fullCode = Object.entries(FILE_CONTENTS)
    .map(([filename, content]) => `/* ==========================================\n   FILE: ${filename}\n   ========================================== */\n\n${content}`)
    .join('\n\n\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(fullCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 bg-slate-900/95 backdrop-blur-md z-50 flex items-center justify-center p-4 lg:p-8">
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-7xl h-full flex flex-col overflow-hidden border border-white/20">
        <div className="flex justify-between items-center p-8 border-b border-slate-100 bg-slate-50 shrink-0">
          <div>
            <h2 className="text-3xl font-black text-slate-800 flex items-center gap-3">
                <FileCode className="w-8 h-8 text-blue-600" />
                كود المصدر الكامل
            </h2>
            <p className="text-slate-500 text-lg font-bold mt-1">قم بنسخ هذا الكود واستخدمه في أي محرر ذكاء اصطناعي آخر</p>
          </div>
          <div className="flex gap-4">
            <button 
              onClick={handleCopy}
              className={`flex items-center gap-3 px-8 py-4 ${copied ? 'bg-emerald-600' : 'bg-blue-600'} text-white rounded-2xl hover:brightness-110 transition-all font-black text-xl shadow-xl active:scale-95`}
            >
              {copied ? <Check className="w-7 h-7" /> : <Copy className="w-7 h-7" />}
              {copied ? 'تم النسخ بنجاح' : 'نسخ الكود بالكامل'}
            </button>
            <button onClick={onClose} className="p-3 hover:bg-slate-200 rounded-2xl transition-colors">
              <X className="w-10 h-10 text-slate-400" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-[#1e1e1e] p-8 font-mono text-base leading-relaxed" dir="ltr">
          <div className="bg-[#2d2d2d] border border-white/5 rounded-2xl p-8 shadow-inner">
            <pre className="whitespace-pre-wrap selection:bg-blue-500/30 text-emerald-400">
              {fullCode}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
