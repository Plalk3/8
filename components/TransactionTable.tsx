import React, { useState, useMemo, useEffect } from 'react';
import { Transaction, BalanceStatus, Expenses } from '../types';
import { formatCurrency, formatDate, calculateTransaction, toArabicNumerals, getArabicDayName, evaluateMathExpression, getColumnValue } from '../utils';
import { Trash2, Edit, Check, ChevronUp, Filter, X, Search } from 'lucide-react';
import { DRIVER_NAMES } from '../drivers';
import ExcelCell from './ExcelCell';

interface TransactionTableProps {
  transactions: Transaction[];
  onDelete: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  onCashUpdate: (id: string, value: number) => void;
  onCustodyUpdate: (id: string, value: number) => void;
  onExpenseUpdate: (id: string, field: keyof Expenses, value: number) => void;
  onQuickAdd: (transaction: Transaction) => void;
  onSettlementDateUpdate: (id: string, date: string) => void;
  isExternalFilter: boolean;
  activeFilters: Record<string, string[]>;
  onFilterChange: (filters: Record<string, string[]>) => void;
  dailyStats: Record<string, { manual?: string, supervisorName?: string, supervisorCash?: string }>;
  onDailyStatsUpdate: (dateKey: string, field: 'manual' | 'supervisorName' | 'supervisorCash', value: string) => void;
  uniqueRoutes?: string[];
  uniqueSupervisors?: string[];
}

const cellStyle = "text-xs px-1 py-1 rounded bg-transparent text-slate-900 font-bold h-7 relative";

const TransactionTable: React.FC<TransactionTableProps> = ({ 
  transactions, 
  onDelete, 
  onEdit, 
  onCashUpdate, 
  onCustodyUpdate,
  onExpenseUpdate, 
  onQuickAdd, 
  onSettlementDateUpdate, 
  isExternalFilter, 
  activeFilters,
  onFilterChange,
  uniqueRoutes = [],
  uniqueSupervisors = []
}) => {
  const defaultNewRow = {
    date: new Date().toISOString().split('T')[0],
    driverName: '',
    vehicleNumber: '',
    supervisor: '',
    branchesCount: '',
    route: '',
    custodyAmount: '',
    cashRepayment: '',
    expenses: { fuel: '', roadTolls: '', scale: '', maintenance: '', tips: '', trafficFines: '' },
    settlementDate: '',
    notes: ''
  };

  const [newRow, setNewRow] = useState(defaultNewRow);
  const [visibleCount, setVisibleCount] = useState(50);
  
  const [openFilterColumn, setOpenFilterColumn] = useState<string | null>(null);
  const [filterSearchQuery, setFilterSearchQuery] = useState('');

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 50);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.filter-container')) return;
      setOpenFilterColumn(null);
      setFilterSearchQuery('');
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const getUniqueValues = (key: string) => {
    const values = new Set<string>();
    transactions.forEach(t => {
      const val = getColumnValue(t, key);
      if (val !== undefined && val !== null) values.add(val);
    });
    return Array.from(values).sort();
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter(t => {
      return Object.entries(activeFilters).every(([key, selectedValues]) => {
        const values = selectedValues as string[];
        if (!values || values.length === 0) return true; 
        const val = getColumnValue(t, key);
        return values.includes(val);
      });
    });
  }, [transactions, activeFilters]);

  const isFiltering = isExternalFilter || Object.values(activeFilters).some((v: any) => v && v.length > 0);

  const visibleTransactions = useMemo(() => {
    if (filteredTransactions.length <= visibleCount) return filteredTransactions;
    return filteredTransactions.slice(filteredTransactions.length - visibleCount);
  }, [filteredTransactions, visibleCount]);

  const calculateNewRowValue = (val: string) => evaluateMathExpression(val);

  const liveCalculations = useMemo(() => {
    const expenses = {
      fuel: evaluateMathExpression(newRow.expenses.fuel),
      roadTolls: evaluateMathExpression(newRow.expenses.roadTolls),
      scale: evaluateMathExpression(newRow.expenses.scale),
      maintenance: evaluateMathExpression(newRow.expenses.maintenance),
      tips: evaluateMathExpression(newRow.expenses.tips),
      trafficFines: evaluateMathExpression(newRow.expenses.trafficFines),
    };
    
    const totalExpenses = Object.values(expenses).reduce((a, b) => a + b, 0);
    const custody = evaluateMathExpression(newRow.custodyAmount);
    const cash = evaluateMathExpression(newRow.cashRepayment);
    const netBalance = (totalExpenses + cash) - custody;

    return { totalExpenses, netBalance };
  }, [newRow]);

  // Grand total calculation (Only shows when filtering)
  const grandTotal = useMemo(() => {
      if (!isFiltering) return null;
      return filteredTransactions.reduce((acc, t) => ({
          custody: acc.custody + t.custodyAmount,
          roadTolls: acc.roadTolls + (t.expenses.roadTolls || 0),
          scale: acc.scale + (t.expenses.scale || 0),
          fuel: acc.fuel + (t.expenses.fuel || 0),
          tips: acc.tips + (t.expenses.tips || 0),
          trafficFines: acc.trafficFines + (t.expenses.trafficFines || 0),
          maintenance: acc.maintenance + (t.expenses.maintenance || 0),
          totalExpenses: acc.totalExpenses + t.totalExpenses,
          cashRepayment: acc.cashRepayment + (t.cashRepayment || 0),
          netBalance: acc.netBalance + t.netBalance
      }), { custody: 0, roadTolls: 0, scale: 0, fuel: 0, tips: 0, trafficFines: 0, maintenance: 0, totalExpenses: 0, cashRepayment: 0, netBalance: 0 });
  }, [filteredTransactions, isFiltering]);

  const handleQuickSave = () => {
    if (!newRow.driverName) return;

    let finalSettlementDate = undefined;
    if (newRow.settlementDate) {
        finalSettlementDate = newRow.settlementDate;
    } else if (liveCalculations.netBalance === 0) {
        finalSettlementDate = newRow.date;
    }

    const transaction = calculateTransaction({
      date: newRow.date,
      driverName: newRow.driverName,
      vehicleNumber: newRow.vehicleNumber,
      supervisor: newRow.supervisor,
      branchesCount: Number(newRow.branchesCount) || 0,
      route: newRow.route,
      custodyAmount: calculateNewRowValue(String(newRow.custodyAmount)),
      cashRepayment: calculateNewRowValue(String(newRow.cashRepayment)),
      settlementDate: finalSettlementDate,
      expenses: {
        fuel: calculateNewRowValue(String(newRow.expenses.fuel)),
        roadTolls: calculateNewRowValue(String(newRow.expenses.roadTolls)),
        scale: calculateNewRowValue(String(newRow.expenses.scale)),
        maintenance: calculateNewRowValue(String(newRow.expenses.maintenance)),
        tips: calculateNewRowValue(String(newRow.expenses.tips)),
        trafficFines: calculateNewRowValue(String(newRow.expenses.trafficFines)),
      },
      notes: newRow.notes
    });
    onQuickAdd(transaction);
    setNewRow(defaultNewRow);
    
    // Focus logic remains same
    setTimeout(() => {
        const el = document.querySelector(`div[data-grid-row="${visibleTransactions.length}"][data-grid-col="-4"]`) as HTMLElement;
        if(el) el.focus();
    }, 50);
  };

  const updateNewRow = (field: string, value: any) => setNewRow(prev => ({ ...prev, [field]: value }));
  const updateNewExpense = (field: keyof Expenses, value: any) => setNewRow(prev => ({ ...prev, expenses: { ...prev.expenses, [field]: value } }));

  // --- Grid Navigation Logic ---
  const handleCellNavigation = (e: React.KeyboardEvent | { key: string }, rowIndex: number, colIndex: number) => {
      let nextRow = rowIndex;
      let nextCol = colIndex;

      // Special handling for Enter key in New Row -> Trigger Save
      if (rowIndex === visibleTransactions.length && (e as any).key === 'Enter') {
          handleQuickSave();
          return;
      }

      if ((e as any).key === 'ArrowUp') nextRow--;
      if ((e as any).key === 'ArrowDown' || (e as any).key === 'Enter') nextRow++;
      
      if ((e as any).key === 'ArrowLeft') nextCol++;
      if ((e as any).key === 'ArrowRight') nextCol--;

      // Try to find the next cell (div or input)
      const selector = `[data-grid-row="${nextRow}"][data-grid-col="${nextCol}"]`;
      const nextEl = document.querySelector(selector) as HTMLElement;
      if (nextEl) {
          nextEl.focus();
      }
  };

  // Helper for filter checkboxes
  const toggleFilter = (key: string, value: string) => {
    const current = activeFilters[key];
    const allValues = getUniqueValues(key);
    const currentSelection = current === undefined ? allValues : current;
    
    let newSelection;
    if (currentSelection.includes(value)) {
       newSelection = currentSelection.filter(v => v !== value);
    } else {
       newSelection = [...currentSelection, value];
    }

    const newFilters = { ...activeFilters };
    if (newSelection.length === allValues.length) {
        delete newFilters[key];
    } else {
        newFilters[key] = newSelection;
    }
    onFilterChange(newFilters);
  };

  const FilterHeader = ({ label, columnKey, width, className }: { label: string, columnKey: string, width: string, className?: string }) => {
    const uniqueValues = useMemo(() => getUniqueValues(columnKey), [transactions, columnKey]);
    const filteredUniqueValues = useMemo(() => 
      uniqueValues.filter(v => String(v).toLowerCase().includes(filterSearchQuery.toLowerCase())),
      [uniqueValues, filterSearchQuery]
    );
    
    const isActive = activeFilters[columnKey] !== undefined;
    const isOpen = openFilterColumn === columnKey;
    const isAllSelected = activeFilters[columnKey] === undefined || activeFilters[columnKey].length === uniqueValues.length;

    const handleSelectAll = () => {
        if (isAllSelected) {
            onFilterChange({ ...activeFilters, [columnKey]: [] });
        } else {
            const { [columnKey]: _, ...rest } = activeFilters;
            onFilterChange(rest);
        }
    };

    const hasBg = className?.includes('bg-');
    const stickyClass = `sticky top-0 z-20 ${hasBg ? '' : 'bg-slate-200 text-slate-800'}`;

    return (
      <th className={`${width} px-1 py-2 text-center ${stickyClass} group ${className || ''} border-b border-slate-300 align-middle`}>
        <div className="flex items-center justify-center gap-1 w-full min-h-[24px]">
           <span className="text-[11px] font-bold whitespace-nowrap">{label}</span>
           <button 
             onClick={(e) => { e.stopPropagation(); setOpenFilterColumn(isOpen ? null : columnKey); setFilterSearchQuery(''); }}
             className={`p-0.5 rounded hover:bg-black/10 shrink-0 ${isActive ? 'text-blue-700 bg-blue-100' : 'text-slate-400 opacity-50 group-hover:opacity-100'} transition-all`}
           >
             <Filter className="w-3 h-3" strokeWidth={2.5} />
           </button>
        </div>
        
        {isOpen && (
           <div className="filter-container absolute top-full right-0 mt-1 w-48 bg-white rounded-lg shadow-xl border border-slate-200 z-50 text-right overflow-hidden flex flex-col max-h-80">
             <div className="p-2 border-b border-slate-700 bg-slate-900 flex flex-col gap-2 rounded-t-lg">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-300">تصفية {label}</span>
                  <button onClick={() => setOpenFilterColumn(null)}><X className="w-4 h-4 text-slate-400 hover:text-white" /></button>
                </div>
                <div className="relative">
                  <input 
                    autoFocus
                    type="text" 
                    placeholder="اكتب للبحث..."
                    value={filterSearchQuery}
                    onChange={(e) => setFilterSearchQuery(e.target.value)}
                    className="w-full text-xs p-2 pr-8 bg-slate-800 border border-slate-700 rounded outline-none focus:border-blue-500 text-white placeholder:text-slate-500 shadow-inner"
                  />
                  <Search className="w-3 h-3 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2" />
                </div>
             </div>
             <div className="overflow-y-auto flex-1 p-2 space-y-1 bg-white">
                {!filterSearchQuery && (
                  <label className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-1.5 rounded border-b border-slate-100 mb-1">
                      <input 
                          type="checkbox"
                          checked={isAllSelected}
                          onChange={handleSelectAll}
                          className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                      />
                      <span className="text-xs font-bold text-slate-800">اختيار الكل</span>
                  </label>
                )}

                {filteredUniqueValues.map(val => {
                   const isChecked = activeFilters[columnKey] === undefined || activeFilters[columnKey].includes(val);
                   return (
                     <label key={val} className="flex items-center gap-2 cursor-pointer hover:bg-slate-50 p-1.5 rounded">
                       <input 
                         type="checkbox" 
                         checked={isChecked}
                         onChange={() => toggleFilter(columnKey, val)}
                         className="rounded text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                       />
                       <span className="text-xs text-slate-700 truncate">{val === 'CREDIT' ? 'له' : val === 'DEBIT' ? 'عليه' : val === 'BALANCED' ? 'خالص' : val}</span>
                     </label>
                   )
                })}
             </div>
           </div>
        )}
      </th>
    );
  };

  const renderBalanceCell = (amount: number, status: string | BalanceStatus) => {
      let colorClass = "bg-green-100 text-green-900 border-green-300";
      let label = "خالص";
      if (amount > 0) {
        colorClass = "bg-yellow-100 text-yellow-900 border-yellow-300";
        label = "له";
      } else if (amount < 0) {
        colorClass = "bg-red-100 text-red-900 border-red-300";
        label = "عليه";
      }
      return (
        <div className={`px-0.5 py-0.5 rounded border text-center flex flex-col items-center justify-center w-full h-full min-h-[28px] ${colorClass}`}>
          <span className="text-sm font-black leading-none">{formatCurrency(Math.abs(amount))}</span>
          {amount !== 0 && <span className="text-[10px] opacity-80 leading-none mt-0.5">{label}</span>}
        </div>
      );
  };

  const currentRowIndex = visibleTransactions.length;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 flex flex-col h-[calc(100vh-14rem)]">
      <datalist id="quick-driver-list">
        {DRIVER_NAMES.map(name => <option key={name} value={name} />)}
      </datalist>
      <datalist id="quick-routes-list">
        {uniqueRoutes.map(r => <option key={r} value={r} />)}
      </datalist>
      <datalist id="quick-supervisors-list">
        {uniqueSupervisors.map(s => <option key={s} value={s} />)}
      </datalist>
      <div 
        className={`overflow-auto flex-1 [&::-webkit-scrollbar]:w-3 [&::-webkit-scrollbar]:h-3 [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:bg-slate-600 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-700`}
      >
        <table dir="rtl" className="w-full text-xs text-right border-collapse relative table-fixed">
          <thead className="text-slate-700 border-b border-slate-300 font-bold shadow-sm select-none h-10">
            <tr>
              <FilterHeader label="اليوم" columnKey="day" width="w-[5%]" />
              <FilterHeader label="التاريخ" columnKey="date" width="w-[5%]" />
              <FilterHeader label="سيارة" columnKey="vehicleNumber" width="w-[5%]" />
              <FilterHeader label="السائق" columnKey="driverName" width="w-[11%]" />
              
              <FilterHeader label="المشرف" columnKey="supervisor" width="w-[6%]" />
              <FilterHeader label="#" columnKey="branchesCount" width="w-[3%]" />
              <FilterHeader label="خط" columnKey="route" width="w-[5%]" />
              
              <FilterHeader label="العهدة" columnKey="custodyAmount" width="w-[6%]" className="bg-blue-100 text-blue-900" />
              
              <FilterHeader label="كارتة طريق" columnKey="roadTolls" width="w-[4.5%]" />
              <FilterHeader label="ميزان" columnKey="scale" width="w-[4%]" />
              <FilterHeader label="سولار" columnKey="fuel" width="w-[4%]" />
              <FilterHeader label="اكرامية" columnKey="tips" width="w-[4%]" />
              <FilterHeader label="مصالحة" columnKey="trafficFines" width="w-[4.5%]" />
              <FilterHeader label="صيانة" columnKey="maintenance" width="w-[4%]" />
              <FilterHeader label="المصاريف" columnKey="totalExpenses" width="w-[6%]" />
              
              <FilterHeader label="نقدي" columnKey="cashRepayment" width="w-[5%]" className="text-green-900 bg-green-100" />
              <FilterHeader label="تاريخ التسوية" columnKey="settlementDate" width="w-[7%]" className="text-slate-800 bg-slate-200 text-xs" />

              <FilterHeader label="صافي" columnKey="status" width="w-[5%]" />
              <th className="px-0.5 py-2 w-[5%] text-center font-bold text-indigo-900 bg-indigo-100 sticky top-0 z-20 text-xs border-b border-slate-300">تراكمي</th>
              <th className="px-0.5 py-2 w-auto text-center bg-slate-200 sticky top-0 z-20 text-xs border-b border-slate-300">ملاحظات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
             {visibleTransactions.length === 0 && (
                <tr><td colSpan={20} className="text-center py-8 text-slate-400">لا توجد بيانات تطابق التصفية الحالية</td></tr>
             )}
             {filteredTransactions.length > visibleCount && (
              <tr className="no-print">
                <td colSpan={20} className="p-2 text-center bg-slate-50">
                  <button 
                    onClick={handleLoadMore}
                    className="flex items-center justify-center gap-2 mx-auto px-4 py-1 text-blue-600 font-bold hover:bg-blue-50 rounded-lg transition-colors text-xs"
                  >
                    <ChevronUp className="w-3 h-3" />
                    عرض المعاملات السابقة
                  </button>
                </td>
              </tr>
            )}
            {visibleTransactions.map((t, index) => {
              const cumBal = t.cumulativeBalance || 0;
              
              const isAhmed = t.supervisor && t.supervisor.includes('احمد');

              let rowClass = "hover:bg-slate-50 transition-colors group";
              if (isAhmed) rowClass = "bg-amber-100 hover:bg-amber-200 transition-colors group";

              let driverColorClass = "text-slate-900";
              if (t.netBalance > 0) driverColorClass = "text-yellow-700";
              else if (t.netBalance < 0) driverColorClass = "text-red-700";
              else driverColorClass = "text-green-700";

              return (
                <React.Fragment key={t.id}>
                  <tr className={`${rowClass}`}>
                    <td className="px-0.5 py-1 text-center text-slate-500 text-xs bg-slate-50/50">{getArabicDayName(t.date)}</td>
                    <td className="px-0.5 py-1 text-center text-xs">{formatDate(t.date)}</td>
                    <td className={`px-0.5 py-1 text-center font-bold text-slate-700 text-xs`}>{toArabicNumerals(t.vehicleNumber)}</td>
                    <td className={`px-0.5 py-1 text-center font-bold text-xs ${driverColorClass} break-words leading-tight truncate`} title={t.driverName}>{t.driverName}</td>
                    
                    <td className="px-0.5 py-1 text-center text-xs text-slate-700 truncate" title={t.supervisor}>{t.supervisor}</td>
                    <td className="px-0.5 py-1 text-center font-bold text-slate-900 text-xs">{toArabicNumerals(t.branchesCount) || '-'}</td>
                    <td className="px-0.5 py-1 text-center text-xs truncate" title={t.route}>{t.route}</td>
                    
                    <td className="px-0.5 py-1 bg-blue-50/30 relative">
                        <ExcelCell 
                            initialValue={t.custodyAmount} 
                            onCommit={(v) => onCustodyUpdate(t.id, evaluateMathExpression(v))}
                            className={cellStyle + " text-blue-700"} 
                            coords={{r: index, c: 0}} 
                            onNavigate={handleCellNavigation} 
                        />
                    </td>
                    
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.roadTolls} onCommit={(v) => onExpenseUpdate(t.id, 'roadTolls', evaluateMathExpression(v))} coords={{r: index, c: 1}} onNavigate={handleCellNavigation} className={cellStyle} /></td>
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.scale} onCommit={(v) => onExpenseUpdate(t.id, 'scale', evaluateMathExpression(v))} coords={{r: index, c: 2}} onNavigate={handleCellNavigation} className={cellStyle} /></td>
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.fuel} onCommit={(v) => onExpenseUpdate(t.id, 'fuel', evaluateMathExpression(v))} coords={{r: index, c: 3}} onNavigate={handleCellNavigation} className={cellStyle} /></td>
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.tips} onCommit={(v) => onExpenseUpdate(t.id, 'tips', evaluateMathExpression(v))} coords={{r: index, c: 4}} onNavigate={handleCellNavigation} className={cellStyle} /></td>
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.trafficFines} onCommit={(v) => onExpenseUpdate(t.id, 'trafficFines', evaluateMathExpression(v))} coords={{r: index, c: 5}} onNavigate={handleCellNavigation} className={cellStyle} /></td>
                    <td className="px-0 py-1 relative"><ExcelCell initialValue={t.expenses.maintenance} onCommit={(v) => onExpenseUpdate(t.id, 'maintenance', evaluateMathExpression(v))} coords={{r: index, c: 6}} onNavigate={handleCellNavigation} className={cellStyle} /></td>

                    <td className="px-0.5 py-1 text-center font-bold text-sm text-slate-900">{formatCurrency(t.totalExpenses)}</td>
                    
                    <td className="px-0.5 py-1 bg-green-50/30 relative">
                       <ExcelCell 
                            initialValue={t.cashRepayment} 
                            onCommit={(v) => onCashUpdate(t.id, evaluateMathExpression(v))}
                            className={cellStyle + " text-green-700"} 
                            coords={{r: index, c: 7}} 
                            onNavigate={handleCellNavigation} 
                        />
                    </td>
                    <td className="px-0.5 py-1 text-center relative group w-full h-full min-h-[1.5rem]">
                        <ExcelCell 
                            initialValue={t.settlementDate || ''} 
                            onCommit={(val) => onSettlementDateUpdate(t.id, val)} 
                            className={cellStyle + " text-center"} 
                            coords={{r: index, c: 8}} 
                            onNavigate={handleCellNavigation} 
                            isDate={true}
                            placeholder="يوم/شهر/سنة"
                        />
                    </td>
                    <td className="px-0.5 py-0.5">{renderBalanceCell(t.netBalance, t.status)}</td>
                    <td className="px-0.5 py-0.5 bg-indigo-50/20">{renderBalanceCell(cumBal, 'BALANCED')}</td>
                    
                    <td className="px-0.5 py-1 relative">
                      <div className="flex items-center justify-between gap-1 overflow-hidden">
                        <span className="text-xs text-slate-500 truncate w-full" title={t.notes}>{t.notes || '-'}</span>
                        <div className="flex items-center opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 bg-white shadow-sm border rounded no-print z-20">
                          <button onClick={() => onEdit(t)} className="p-1 text-slate-400 hover:text-blue-600 hover:bg-blue-50"><Edit className="w-3 h-3" /></button>
                          <button onClick={() => onDelete(t.id)} className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-3 h-3" /></button>
                        </div>
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              );
            })}
            
            {isFiltering && grandTotal && (
               <tr className="bg-slate-900 text-white font-bold text-xs border-t-4 border-slate-700">
                  <td colSpan={7} className="px-2 py-2 text-center text-sm">الإجمالي</td>
                  <td className="px-0.5 py-2 text-center text-sm text-blue-300">{formatCurrency(grandTotal.custody)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.roadTolls)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.scale)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.fuel)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.tips)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.trafficFines)}</td>
                  <td className="px-0 py-2 text-center text-xs text-slate-300">{toArabicNumerals(grandTotal.maintenance)}</td>
                  <td className="px-0.5 py-2 text-center text-sm text-orange-300">{formatCurrency(grandTotal.totalExpenses)}</td>
                  <td className="px-0.5 py-2 text-center text-sm text-green-300">{formatCurrency(grandTotal.cashRepayment)}</td>
                  <td colSpan={1}></td>
                  <td className="px-0.5 py-2 text-center text-sm">
                      <span className={grandTotal.netBalance > 0 ? 'text-yellow-300' : grandTotal.netBalance < 0 ? 'text-red-300' : 'text-green-300'}>
                         {formatCurrency(Math.abs(grandTotal.netBalance))}
                      </span>
                  </td>
                  <td colSpan={2}></td>
               </tr>
            )}

            <tr className="bg-white border-t border-slate-200 hover:bg-slate-50 transition-colors no-print">
               <td className="px-0.5 py-1 text-center text-slate-400 text-xs">{newRow.date ? getArabicDayName(newRow.date) : '-'}</td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        initialValue={newRow.date} 
                        onCommit={(val) => updateNewRow('date', val)} 
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -6}} 
                        onNavigate={handleCellNavigation} 
                        isDate={true}
                   />
               </td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        placeholder="السيارة" 
                        initialValue={newRow.vehicleNumber} 
                        onCommit={(val) => updateNewRow('vehicleNumber', val)}
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -5}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        placeholder="السائق" 
                        list="quick-driver-list" 
                        initialValue={newRow.driverName} 
                        onCommit={(val) => updateNewRow('driverName', val)}
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -4}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        placeholder="مشرف" 
                        list="quick-supervisors-list" 
                        initialValue={newRow.supervisor} 
                        onCommit={(val) => updateNewRow('supervisor', val)}
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -3}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        placeholder="#" 
                        initialValue={newRow.branchesCount} 
                        onCommit={(val) => updateNewRow('branchesCount', val)}
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -2}} 
                        onNavigate={handleCellNavigation} 
                        type="number"
                   />
               </td>
               <td className="px-0.5 py-1 relative">
                   <ExcelCell 
                        placeholder="خط" 
                        list="quick-routes-list" 
                        initialValue={newRow.route} 
                        onCommit={(val) => updateNewRow('route', val)}
                        className={cellStyle} 
                        coords={{r: currentRowIndex, c: -1}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0.5 py-1 bg-blue-50/30 relative">
                   <ExcelCell 
                        placeholder="عهدة" 
                        initialValue={newRow.custodyAmount} 
                        onCommit={(v) => updateNewRow('custodyAmount', evaluateMathExpression(v))}
                        className={`${cellStyle} text-blue-700 font-bold`} 
                        coords={{r: currentRowIndex, c: 0}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="كارتة" initialValue={newRow.expenses.roadTolls} onCommit={(v) => updateNewExpense('roadTolls', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 1}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="ميزان" initialValue={newRow.expenses.scale} onCommit={(v) => updateNewExpense('scale', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 2}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="سولار" initialValue={newRow.expenses.fuel} onCommit={(v) => updateNewExpense('fuel', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 3}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="اكرامية" initialValue={newRow.expenses.tips} onCommit={(v) => updateNewExpense('tips', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 4}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="مصالحة" initialValue={newRow.expenses.trafficFines} onCommit={(v) => updateNewExpense('trafficFines', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 5}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0 py-1 relative"><ExcelCell placeholder="صيانة" initialValue={newRow.expenses.maintenance} onCommit={(v) => updateNewExpense('maintenance', evaluateMathExpression(v))} className={cellStyle} coords={{r: currentRowIndex, c: 6}} onNavigate={handleCellNavigation} /></td>
               <td className="px-0.5 py-1 font-bold text-slate-900 text-center text-sm">{liveCalculations.totalExpenses > 0 ? formatCurrency(liveCalculations.totalExpenses) : '-'}</td>
               <td className="px-0.5 py-1 bg-green-50/30 relative">
                   <ExcelCell 
                        placeholder="نقدي" 
                        initialValue={newRow.cashRepayment} 
                        onCommit={(v) => updateNewRow('cashRepayment', evaluateMathExpression(v))}
                        className={`${cellStyle} text-green-700 font-bold border-green-300`} 
                        coords={{r: currentRowIndex, c: 7}} 
                        onNavigate={handleCellNavigation} 
                   />
               </td>
               <td className="px-0.5 py-1 text-center text-slate-300 relative">
                  <ExcelCell 
                        initialValue={newRow.settlementDate} 
                        onCommit={(val) => updateNewRow('settlementDate', val)} 
                        className={`${cellStyle} text-xs px-0`} 
                        coords={{r: currentRowIndex, c: 8}} 
                        onNavigate={handleCellNavigation} 
                        isDate={true}
                        placeholder="يوم/شهر/سنة"
                   />
               </td>
               <td className="px-0.5 py-1">
                 <div className={`px-0.5 py-0.5 rounded border text-center flex flex-col items-center justify-center w-full h-full min-h-[28px] ${liveCalculations.netBalance > 0 ? 'bg-yellow-100 text-yellow-900 font-bold border-yellow-300' : liveCalculations.netBalance < 0 ? 'bg-red-100 text-red-900 font-bold border-red-300' : 'bg-green-100 text-green-900 font-bold border-green-300'}`}>
                    <span className="text-sm font-black leading-none">{liveCalculations.netBalance !== 0 ? formatCurrency(Math.abs(liveCalculations.netBalance)) : '-'}</span>
                    {liveCalculations.netBalance !== 0 && <span className="text-[10px] opacity-80 mt-0.5">{liveCalculations.netBalance > 0 ? 'له' : 'عليه'}</span>}
                 </div>
               </td>
               <td className="px-0.5 py-1 text-center text-slate-300">-</td>
               <td className="px-0.5 py-1 relative flex items-center gap-1">
                 <input 
                    type="text" 
                    placeholder="ملاحظات" 
                    value={newRow.notes} 
                    onChange={e => updateNewRow('notes', e.target.value)} 
                    onKeyDown={(e) => { if(e.key === 'Enter') handleQuickSave(); }}
                    data-grid-row={currentRowIndex}
                    data-grid-col={9}
                    className={cellStyle + " w-full bg-slate-50 border border-slate-300"} 
                 />
                 <button onClick={handleQuickSave} disabled={!newRow.driverName} className="p-1 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"><Check className="w-3 h-3" /></button>
               </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default TransactionTable;