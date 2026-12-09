import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  dateToISO,
  formatISOToDisplay,
  getMinAllowedISO,
  getTodayLocalISO,
} from '../utils/dateUtils';

interface DatePickerDDMMYYYYProps {
  value: string; // YYYY-MM-DD
  onChange: (isoDate: string) => void;
  id?: string;
}

const THAI_MONTHS = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const WEEKDAYS_SHORT = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

export const DatePickerDDMMYYYY: React.FC<DatePickerDDMMYYYYProps> = ({
  value,
  onChange,
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const todayISO = getTodayLocalISO();
  const minISO = getMinAllowedISO(7);

  const initialViewDate = useMemo(() => {
    const base = value || todayISO;
    const [y, m] = base.split('-').map(Number);
    return { year: y, month: m - 1 };
  }, [value, todayISO]);

  const [viewYear, setViewYear] = useState(initialViewDate.year);
  const [viewMonth, setViewMonth] = useState(initialViewDate.month);

  useEffect(() => {
    if (isOpen) {
      const base = value || todayISO;
      const [y, m] = base.split('-').map(Number);
      setViewYear(y);
      setViewMonth(m - 1);
    }
  }, [isOpen, value, todayISO]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const cellDate = new Date(viewYear, viewMonth, d);
      cells.push({ day: d, iso: dateToISO(cellDate) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#B8DEC9] rounded-xl text-left text-[#133827] flex items-center justify-between gap-2 hover:border-[#5DAE84] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/30 transition-colors"
      >
        <span className="font-medium tabular-nums">{formatISOToDisplay(value)}</span>
        <Calendar className="w-4 h-4 text-[#2E7D5B] shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 z-40 w-72 bg-white border border-[#CBE4D6] rounded-2xl shadow-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#2E7D5B] hover:bg-[#EAF6EF] transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm font-semibold text-[#133827]">
              {THAI_MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="เดือนถัดไป"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-[#2E7D5B] hover:bg-[#EAF6EF] transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS_SHORT.map((day) => (
              <div
                key={day}
                className="text-center text-xs font-medium text-[#547564] py-1"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }

              const isDisabled = cell.iso < minISO || cell.iso > todayISO;
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayISO;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(cell.iso!);
                    setIsOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-medium tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-[#1E6B4B] text-white font-semibold'
                      : isDisabled
                        ? 'text-[#A5BEB0] opacity-45 cursor-not-allowed'
                        : isToday
                          ? 'bg-[#DFF2E7] text-[#133827] hover:bg-[#C6E8D4]'
                          : 'text-[#133827] hover:bg-[#EFF8F3]'
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-3 border-t border-[#E4F2EA] flex items-center justify-between text-xs text-[#4C6D5C]">
            <span>ย้อนหลังได้ไม่เกิน 7 วัน</span>
            <button
              type="button"
              onClick={() => {
                onChange(todayISO);
                setIsOpen(false);
              }}
              className="font-semibold text-[#1E6B4B] hover:underline whitespace-nowrap shrink-0"
            >
              เลือกวันนี้
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
