import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { X, ArrowLeft, Upload, Table } from 'lucide-react';

interface ImportWizardProps {
  onClose: () => void;
  onImport: (data: any[]) => void;
  title?: string;
  expectedFields: { key: string; label: string; required?: boolean }[];
}

const ImportWizard: React.FC<ImportWizardProps> = ({ onClose, onImport, title = "استيراد بيانات", expectedFields }) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [fileData, setFileData] = useState<any[][]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, number>>({});

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const bstr = evt.target?.result;
      const wb = XLSX.read(bstr, { type: 'binary' });
      const wsname = wb.SheetNames[0];
      const ws = wb.Sheets[wsname];
      const data = XLSX.utils.sheet_to_json(ws, { header: 1 }) as any[][];
      
      if (data.length > 0) {
        // Find the header row (row with most non-empty strings)
        let headerRowIdx = 0;
        let maxCols = 0;
        
        data.slice(0, 10).forEach((row, idx) => {
            const cols = row.filter(c => typeof c === 'string').length;
            if (cols > maxCols) {
                maxCols = cols;
                headerRowIdx = idx;
            }
        });

        const detectedHeaders = data[headerRowIdx].map(String);
        setHeaders(detectedHeaders);
        setFileData(data.slice(headerRowIdx + 1));
        
        // Auto-map based on names
        const newMapping: Record<string, number> = {};
        expectedFields.forEach(field => {
            const index = detectedHeaders.findIndex(h => h.includes(field.label) || (field.key === 'code' && h.toLowerCase().includes('code')));
            if (index !== -1) newMapping[field.key] = index;
        });
        setMapping(newMapping);
        setStep(2);
      }
    };
    reader.readAsBinaryString(file);
  };

  const handleFinalImport = () => {
      const mappedData = fileData.map(row => {
          const obj: any = {};
          Object.entries(mapping).forEach(([key, colIndex]) => {
              const idx = colIndex as number;
              if (idx !== undefined && idx !== -1) {
                  obj[key] = row[idx];
              }
          });
          return obj;
      });
      onImport(mappedData);
      onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-slate-100 border-b flex justify-between items-center">
            <h3 className="font-bold text-lg text-slate-800">{title} - {step === 1 ? 'رفع الملف' : 'مطابقة الأعمدة'}</h3>
            <button onClick={onClose}><X className="w-5 h-5 text-slate-500 hover:text-red-500" /></button>
        </div>

        <div className="p-6 flex-1 overflow-y-auto">
            {step === 1 ? (
                <div className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-slate-300 rounded-2xl hover:bg-slate-50 transition-colors relative">
                    <input type="file" accept=".xlsx, .xls" onChange={handleFileUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
                    <div className="bg-blue-100 p-4 rounded-full mb-4">
                        <Upload className="w-8 h-8 text-blue-600" />
                    </div>
                    <p className="font-bold text-slate-600 text-lg">اضغط هنا لاختيار ملف Excel</p>
                    <p className="text-sm text-slate-400 mt-2">xlsx, xls</p>
                </div>
            ) : (
                <div className="space-y-6">
                    <p className="text-sm text-slate-500 font-bold bg-yellow-50 p-3 rounded-lg border border-yellow-200">
                        قم باختيار العمود المناسب من ملف الإكسل لكل حقل في النظام.
                    </p>
                    
                    <div className="grid grid-cols-1 gap-4">
                        {expectedFields.map(field => (
                            <div key={field.key} className="flex items-center justify-between border-b border-slate-100 pb-3">
                                <label className="font-bold text-slate-700 w-1/3 flex items-center gap-2">
                                    {field.label}
                                    {field.required && <span className="text-red-500 text-xs">*</span>}
                                </label>
                                <ArrowLeft className="w-4 h-4 text-slate-300" />
                                <select 
                                    className="w-1/2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-blue-500"
                                    value={mapping[field.key] ?? -1}
                                    onChange={(e) => setMapping(prev => ({ ...prev, [field.key]: parseInt(e.target.value) }))}
                                >
                                    <option value={-1}>-- تجاهل --</option>
                                    {headers.map((h, i) => (
                                        <option key={i} value={i}>{h || `عمود ${i+1}`}</option>
                                    ))}
                                </select>
                            </div>
                        ))}
                    </div>

                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                        <h4 className="text-xs font-black text-slate-400 mb-2 uppercase">معاينة البيانات (أول صف)</h4>
                        <div className="flex gap-2 overflow-x-auto pb-2">
                            {expectedFields.map(field => {
                                const colIdx = mapping[field.key];
                                const val = (typeof colIdx === 'number' && colIdx !== -1 && fileData.length > 0) ? fileData[0][colIdx] : '-';
                                return (
                                    <div key={field.key} className="min-w-[100px] max-w-[150px] shrink-0">
                                        <div className="text-[10px] text-slate-500 font-bold truncate">{field.label}</div>
                                        <div className="text-xs font-mono bg-white border px-2 py-1 rounded truncate">{String(val)}</div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>

        <div className="p-4 border-t bg-slate-50 flex justify-end gap-3">
            {step === 2 && <button onClick={() => setStep(1)} className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-200 rounded-lg">عودة</button>}
            <button 
                onClick={onClose} 
                className="px-4 py-2 text-slate-500 font-bold hover:bg-slate-200 rounded-lg"
            >
                إلغاء
            </button>
            {step === 2 && (
                <button 
                    onClick={handleFinalImport}
                    className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-lg"
                >
                    استيراد البيانات
                </button>
            )}
        </div>
      </div>
    </div>
  );
};

export default ImportWizard;