import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { ChevronDown, Download, FileSpreadsheet, FileText, Plus, Trash2 } from 'lucide-react';
import { addExpenseToStore, deleteExpenseFromStore, NirvanaState } from '../../services/dataStore';
import {
  formatCurrency,
  formatDisplayDate,
  formatTime12h,
  getLocalDateKey,
} from '../../utils/format';
import {
  createDefaultPeriodFilter,
  describePeriodFilter,
  matchesPeriodFilter,
  PeriodFilterBar,
  PeriodFilterValue,
} from './PeriodFilterBar';

interface ExpensesTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({ state, onRefreshState }) => {
  const todayKey = getLocalDateKey();
  const [periodFilter, setPeriodFilter] = useState<PeriodFilterValue>(() =>
    createDefaultPeriodFilter()
  );
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  const filteredExpenses = useMemo(
    () => state.expenses.filter((e) => matchesPeriodFilter(e.dateKey, periodFilter)),
    [state.expenses, periodFilter]
  );

  const totalFilteredExpense = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!title.trim() || isNaN(numeric) || numeric <= 0) return;
    const targetDate = periodFilter.mode === 'single' ? periodFilter.singleDate : todayKey;
    addExpenseToStore(title, numeric, note, targetDate);
    onRefreshState();
    setTitle('');
    setAmount('');
    setNote('');
  };

  const rowsForExport = useMemo(() => {
    return filteredExpenses.map((exp, idx) => ({
      'Sr. No.': idx + 1,
      Date: formatDisplayDate(exp.dateKey),
      'Item / Expense Title': exp.title,
      Note: exp.note || '-',
      'Amount (Rs.)': exp.amount,
      Time: formatTime12h(exp.createdAt),
    }));
  }, [filteredExpenses]);

  const downloadCsv = () => {
    const headers = ['Sr. No.', 'Date', 'Item / Expense Title', 'Note', 'Amount (Rs.)', 'Time'];
    const csvLines = [
      headers.join(','),
      ...rowsForExport.map((row) =>
        headers
          .map((h) => `"${String((row as Record<string, unknown>)[h] ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
      `"","","","","Total Expense: ${totalFilteredExpense}",""`,
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Cafe-Nirvana-Expenses-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadMenuOpen(false);
  };

  const downloadExcel = () => {
    const exportData = [
      ...rowsForExport,
      {
        'Sr. No.': '',
        Date: '',
        'Item / Expense Title': 'TOTAL EXPENSE',
        Note: describePeriodFilter(periodFilter),
        'Amount (Rs.)': totalFilteredExpense,
        Time: '',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
    XLSX.writeFile(wb, `Cafe-Nirvana-Expenses-${todayKey}.xlsx`);
    setDownloadMenuOpen(false);
  };

  const downloadPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait' });
    doc.setFontSize(16);
    doc.text('Cafe Nirvana — Expense Report', 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Period: ${describePeriodFilter(periodFilter)} | Total: Rs. ${totalFilteredExpense.toLocaleString('en-IN')}`,
      14,
      23
    );

    autoTable(doc, {
      startY: 28,
      head: [['Sr.', 'Date', 'Item / Expense Title', 'Note', 'Amount']],
      body: [
        ...filteredExpenses.map((exp, idx) => [
          idx + 1,
          formatDisplayDate(exp.dateKey),
          exp.title,
          exp.note || '-',
          `Rs. ${exp.amount}`,
        ]),
        ['', '', 'TOTAL EXPENSE', '', `Rs. ${totalFilteredExpense}`],
      ],
      styles: { fontSize: 9 },
    });
    doc.save(`Cafe-Nirvana-Expenses-${todayKey}.pdf`);
    setDownloadMenuOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header + 5-Mode Filter + Download Data Dropdown */}
      <div className="glass-panel rounded-3xl p-4 space-y-3 relative z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-lg text-[#1C1B29]">
              Daily Cafe Expenses
            </h3>
            <p className="text-xs text-[#7B7894]">
              Log supplies, ingredients, and daily purchases — automatically updates Dashboard Net Profit
            </p>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setDownloadMenuOpen((prev) => !prev)}
              className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download Data</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </button>

            {downloadMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#E9E8F8] shadow-xl p-1.5 space-y-1 z-30">
                <button
                  type="button"
                  onClick={downloadPdf}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-[#E9E8F8]/70 text-left text-xs font-bold text-[#1C1B29] flex items-center gap-2.5 cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-rose-500" />
                  <span>Download as PDF</span>
                </button>
                <button
                  type="button"
                  onClick={downloadCsv}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-[#E9E8F8]/70 text-left text-xs font-bold text-[#1C1B29] flex items-center gap-2.5 cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-[#4A89DC]" />
                  <span>Download as CSV</span>
                </button>
                <button
                  type="button"
                  onClick={downloadExcel}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-[#E9E8F8]/70 text-left text-xs font-bold text-[#1C1B29] flex items-center gap-2.5 cursor-pointer"
                >
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  <span>Download as Excel (.xlsx)</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="pt-2 border-t border-[#E9E8F8]">
          <PeriodFilterBar value={periodFilter} onChange={setPeriodFilter} />
        </div>
      </div>

      {/* Add Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className="glass-panel rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-5">
          <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
            Product / Expense Item Name
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Mozzarella Cheese, Milk, Pizza Bases"
            className="w-full px-4 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-medium focus:outline-none focus:border-[#8DB9F0]"
            required
          />
        </div>

        <div className="sm:col-span-3">
          <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
            Price / Amount (₹)
          </label>
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full px-4 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num font-bold focus:outline-none focus:border-[#8DB9F0]"
            required
          />
        </div>

        <div className="sm:col-span-2">
          <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
            Note (Optional)
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Vendor / qty"
            className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Expense List */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <h4 className="font-display font-bold text-sm text-[#1C1B29]">
          Entries for {describePeriodFilter(periodFilter)} ({filteredExpenses.length})
        </h4>

        {filteredExpenses.length === 0 ? (
          <p className="text-sm text-[#7B7894] py-6 text-center">
            No expenses logged for the selected period.
          </p>
        ) : (
          <div className="space-y-2">
            {filteredExpenses.map((exp, idx) => (
              <div
                key={exp.id}
                className="rounded-2xl bg-white/85 border border-white px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="h-7 w-7 rounded-full bg-[#E9E8F8] text-xs font-mono-num font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-sm text-[#1C1B29] truncate">
                      {exp.title}
                    </p>
                    <p className="text-[11px] text-[#7B7894]">
                      {formatDisplayDate(exp.dateKey)} • {formatTime12h(exp.createdAt)}{' '}
                      {exp.note ? `• ${exp.note}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num font-extrabold text-sm text-[#1C1B29]">
                    {formatCurrency(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      deleteExpenseFromStore(exp.id);
                      onRefreshState();
                    }}
                    className="p-2 rounded-full bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                    aria-label="Delete expense"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Total Filtered Expense Footer */}
        <div className="mt-4 pt-4 border-t border-[#E9E8F8] flex items-center justify-between">
          <span className="font-display font-bold text-base text-[#1C1B29]">
            Total Expense ({describePeriodFilter(periodFilter)})
          </span>
          <span className="font-mono-num font-extrabold text-2xl text-[#E07A4D]">
            {formatCurrency(totalFilteredExpense)}
          </span>
        </div>
      </div>
    </div>
  );
};
