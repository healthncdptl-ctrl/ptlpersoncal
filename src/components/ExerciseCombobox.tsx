import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { CalorieExercise } from '../lib/supabase';
import { formatNumber } from '../utils/dateUtils';

interface ExerciseComboboxProps {
  id?: string;
  exercises: CalorieExercise[];
  value: string;
  onChange: (exerciseName: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
}

export const ExerciseCombobox: React.FC<ExerciseComboboxProps> = ({
  id,
  exercises,
  value,
  onChange,
  disabled = false,
  isLoading = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const filteredExercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return exercises;
    return exercises.filter((item) =>
      item.exercise.toLowerCase().includes(q)
    );
  }, [exercises, query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setHighlightedIndex(0);
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 0);
    }
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const selectItem = (exerciseName: string) => {
    onChange(exerciseName);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filteredExercises.length === 0
          ? 0
          : Math.min(prev + 1, filteredExercises.length - 1)
      );
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      const target = filteredExercises[highlightedIndex];
      if (target) {
        selectItem(target.exercise);
      }
    }
  };

  const triggerLabel = isLoading
    ? 'กำลังโหลดรายการออกกำลังกาย...'
    : value
      ? value
      : exercises.length === 0
        ? 'ไม่พบรายการในตาราง tblCal'
        : '-- เลือกหรือค้นหารายการออกกำลังกาย --';

  return (
    <div className="relative" ref={containerRef}>
      <button
        id={id}
        type="button"
        disabled={disabled || isLoading}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#B8DEC9] rounded-xl text-left text-sm flex items-center justify-between gap-2 hover:border-[#5DAE84] disabled:bg-[#F2F8F4] disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/30 focus-visible:border-[#2E7D5B] transition-colors"
      >
        <span
          className={`truncate ${
            value ? 'text-[#133827] font-medium' : 'text-[#6A8E7B]'
          }`}
        >
          {triggerLabel}
        </span>

        <span className="flex items-center gap-1 shrink-0">
          {value && !disabled && !isLoading && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="ล้างรายการออกกำลังกาย"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              className="w-6 h-6 flex items-center justify-center rounded-md text-[#6A8E7B] hover:bg-[#EAF6EF] hover:text-[#133827]"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[#2E7D5B] transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 z-40 bg-white border border-[#CBE4D6] rounded-2xl shadow-lg overflow-hidden">
          <div className="p-2.5 border-b border-[#E7F3EC] bg-[#F8FCFA]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#5A816D] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="พิมพ์ค้นหารายการออกกำลังกาย..."
                className="w-full min-h-[38px] pl-9 pr-8 py-1.5 bg-white border border-[#C6E4D4] rounded-xl text-sm text-[#133827] placeholder:text-[#89A998] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7D5B]/25 focus-visible:border-[#2E7D5B]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="ล้างคำค้นหา"
                  className="w-6 h-6 flex items-center justify-center rounded-md text-[#6A8E7B] hover:bg-[#EAF6EF] absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-60 overflow-y-auto divide-y divide-[#F2F9F5] py-1"
          >
            {filteredExercises.length === 0 ? (
              <li className="py-6 px-4 text-center text-sm text-[#547564]">
                ไม่พบรายการออกกำลังกายที่ตรงกับ &ldquo;{query}&rdquo;
              </li>
            ) : (
              filteredExercises.map((item, idx) => {
                const isSelected = item.exercise === value;
                const isHighlighted = idx === highlightedIndex;
                return (
                  <li key={item.exercise}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => selectItem(item.exercise)}
                      className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-3 transition-colors ${
                        isSelected
                          ? 'bg-[#E5F5EC] text-[#133827] font-semibold'
                          : isHighlighted
                            ? 'bg-[#F2FAF5] text-[#133827]'
                            : 'text-[#133827] hover:bg-[#F2FAF5]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Check
                          className={`w-4 h-4 shrink-0 ${
                            isSelected
                              ? 'text-[#1E6B4B] opacity-100'
                              : 'opacity-0'
                          }`}
                        />
                        <span className="truncate">{item.exercise}</span>
                      </span>
                      <span className="text-xs text-[#4C6D5C] tabular-nums whitespace-nowrap shrink-0">
                        {formatNumber(item.typecal)} แคล/นาที
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          <div className="px-3.5 py-2 bg-[#F8FCFA] border-t border-[#E7F3EC] text-xs text-[#547564] tabular-nums flex items-center justify-between">
            <span>แสดง {filteredExercises.length} รายการ</span>
            <span>จากทั้งหมด {exercises.length} รายการ</span>
          </div>
        </div>
      )}
    </div>
  );
};
