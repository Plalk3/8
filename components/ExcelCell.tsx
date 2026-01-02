import React, { useState, useEffect, useRef } from 'react';
import { formatDate, parseShortDate } from '../utils';

interface ExcelCellProps {
    initialValue: string | number;
    onCommit: (val: string) => void;
    coords: { r: number, c: number };
    onNavigate: (e: React.KeyboardEvent | { key: string }, r: number, c: number) => void;
    className?: string;
    placeholder?: string;
    type?: string;
    list?: string;
    isDate?: boolean;
    autoFocus?: boolean;
}

const ExcelCell: React.FC<ExcelCellProps> = ({ 
    initialValue, 
    onCommit, 
    coords, 
    onNavigate, 
    className, 
    placeholder, 
    type = 'text',
    list,
    isDate = false,
    autoFocus = false
}) => {
    // Determine display value
    const getDisplay = (v: string | number) => {
        if (isDate && v) return formatDate(v as string);
        return v === 0 ? '' : String(v || '');
    };

    const [value, setValue] = useState(getDisplay(initialValue));
    const [isEditing, setIsEditing] = useState(autoFocus);
    const inputRef = useRef<HTMLInputElement>(null);
    const divRef = useRef<HTMLDivElement>(null);

    // Sync with props if they change externally
    useEffect(() => {
        setValue(getDisplay(initialValue));
    }, [initialValue]);

    useEffect(() => {
        if (isEditing && inputRef.current) {
            inputRef.current.focus();
            inputRef.current.select();
        } else if (!isEditing && divRef.current && autoFocus) {
             // If autofocus was requested but we aren't editing, focus the div (for navigation)
             divRef.current.focus();
        }
    }, [isEditing]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            if (isEditing) {
                commitChange();
            } else {
                setIsEditing(true);
            }
            // Navigate down on Enter
            setTimeout(() => onNavigate({ key: 'Enter' }, coords.r, coords.c), 0);
            return;
        }

        const isNavKey = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key);
        
        if (isNavKey) {
            if (!isEditing) {
                e.preventDefault();
                onNavigate(e, coords.r, coords.c);
            }
        }
    };

    const commitChange = () => {
        setIsEditing(false);
        let finalValue = value;
        
        if (isDate) {
            const parsed = parseShortDate(value);
            if (parsed) finalValue = parsed;
            // If parse fails but input is not empty, reset to initial or keep as is?
            // Current logic: keep as is if not parsed, let parent handle validation or it just saves string
            if (!parsed && value.trim() !== '') {
               // Optional: Revert if invalid date format
               // if (initialValue) finalValue = String(initialValue);
            }
        }

        if (finalValue != initialValue) {
            onCommit(finalValue);
            // Update local display immediately
            if (isDate && finalValue.includes('-')) {
                setValue(formatDate(finalValue));
            } else {
                setValue(finalValue);
            }
        }
    };

    if (isEditing) {
        return (
            <input 
                ref={inputRef}
                type={type === 'number' ? 'text' : type}
                dir="ltr"
                list={list}
                placeholder={placeholder}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onBlur={commitChange}
                onKeyDown={handleKeyDown}
                className={`${className || ''} w-full h-full text-center outline-none bg-white shadow-sm border border-blue-400 rounded z-10 absolute inset-0 text-slate-900 font-bold`}
                autoComplete="off"
            />
        );
    }

    return (
        <div 
            ref={divRef}
            tabIndex={0}
            onClick={() => setIsEditing(true)}
            onFocus={() => { /* Optional: Auto-edit on focus? No, typical Excel behavior is select */ }}
            onKeyDown={handleKeyDown}
            onDoubleClick={() => setIsEditing(true)}
            data-grid-row={coords.r}
            data-grid-col={coords.c}
            className={`${className || ''} w-full h-full flex items-center justify-center outline-none border border-transparent focus:border-blue-500 focus:bg-blue-50/50 cursor-pointer select-none transition-colors overflow-hidden truncate`}
        >
            {value || <span className="opacity-30">{placeholder}</span>}
        </div>
    );
};

export default ExcelCell;
