import React from 'react';
import { Calendar } from 'lucide-react';
import { getLocalDateKey } from '../../utils/format';

export type PeriodFilterMode = 'today' | 'single' | 'range' | 'month' | 'year';

export interface PeriodFilterValue {
  mode: PeriodFilterMode;
  singleDate: string;
  fromDate: string;
  toDate: string;
  month: string; // YYYY-MM
  year: string; // YYYY
}

export function createDefaultPeriodFilter(): PeriodFilterValue {
  const today = getLocalDateKey();
  return {
    mode: 'today',
    singleDate: today,
    fromDate: today,
    toDate: today,
    month: today.slice(0, 7),
    year: today.slice(0, 4),
  };
}

export function matchesPeriodFilter(dateKey: string, filter: PeriodFilterValue): boolean {
  const today = getLocalDateKey();
  if (filter.mode === 'today') return dateKey === today;
  if (filter.mode === 'single') return dateKey === filter.singleDate;
  if (filter.mode === 'range') {
    const start = filter.fromDate <= filter.toDate ? filter.fromDate : filter.toDate;
    const end = filter.fromDate <= filter.toDate ? filter.toDate : filter.fromDate;
    return dateKey >= start && dateKey <= end;
  }
  if (filter.mode === 'month') return dateKey.startsWith(filter.month);
  if (filter.mode === 'year') return dateKey.startsWith(filter.year);
  return true;
}

export function describePeriodFilter(filter: PeriodFilterValue): string {
  if (filter.mode === 'today') return `Today (${getLocalDateKey()})`;
  if (filter.mode === 'single') return filter.singleDate;
  if (filter.mode === 'range') return `${filter.fromDate} to ${filter.toDate}`;
  if (filter.mode === 'month') return filter.month;
  return filter.year;
}

interface PeriodFilterBarProps {
  value: PeriodFilterValue;
  onChange: (next: PeriodFilterValue) => void;
}

const MODES: Array<{ id: PeriodFilterMode; label: string }> = [
  { id: 'today', label: 'Today' },
  { id: 'single', label: 'Single Date' },
  { id: 'range', label: 'Date Range' },
  { id: 'month', label: 'Month' },
  { id: 'year', label: 'Year' },
];

export const PeriodFilterBar: React.FC<PeriodFilterBarProps> = ({ value, onChange }) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Calendar className="h-4 w-4 text-[#4A78D0] mr-0.5 shrink-0" />
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onChange({ ...value, mode: m.id })}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
            value.mode === m.id
              ? 'bg-[#1C1B29] text-white shadow-xs'
              : 'bg-white/90 text-[#4D4B63] hover:bg-white'
          }`}
        >
          {m.label}
        </button>
      ))}

      {value.mode === 'single' && (
        <input
          type="date"
          value={value.singleDate}
          onChange={(e) => onChange({ ...value, singleDate: e.target.value })}
          className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
        />
      )}

      {value.mode === 'range' && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            type="date"
            value={value.fromDate}
            onChange={(e) => onChange({ ...value, fromDate: e.target.value })}
            className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
          />
          <span className="text-xs font-bold text-[#7B7894]">to</span>
          <input
            type="date"
            value={value.toDate}
            onChange={(e) => onChange({ ...value, toDate: e.target.value })}
            className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
          />
        </div>
      )}

      {value.mode === 'month' && (
        <input
          type="month"
          value={value.month}
          onChange={(e) => onChange({ ...value, month: e.target.value })}
          className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
        />
      )}

      {value.mode === 'year' && (
        <input
          type="number"
          min={2024}
          max={2035}
          value={value.year}
          onChange={(e) => onChange({ ...value, year: e.target.value })}
          className="w-24 px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
        />
      )}
    </div>
  );
};
