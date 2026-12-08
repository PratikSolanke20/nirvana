import React, { useMemo, useState } from 'react';
import { Calendar, Plus, Trash2 } from 'lucide-react';
import { addExpenseToStore, deleteExpenseFromStore, NirvanaState } from '../../services/dataStore';
import { formatCurrency, formatTime12h, getLocalDateKey } from '../../utils/format';

interface ExpensesTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

export const ExpensesTab: React.FC<ExpensesTabProps> = ({ state, onRefreshState }) => {
  const [selectedDate, setSelectedDate] = useState(getLocalDateKey());
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const dayExpenses = useMemo(
    () => state.expenses.filter((e) => e.dateKey === selectedDate),
    [state.expenses, selectedDate]
  );

  const totalDayExpense = dayExpenses.reduce((sum, e) => sum + e.amount, 0);

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = parseFloat(amount);
    if (!title.trim() || isNaN(numeric) || numeric <= 0) return;
    addExpenseToStore(title, numeric, note, selectedDate);
    onRefreshState();
    setTitle('');
    setAmount('');
    setNote('');
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-lg text-[#1C1B29]">
            Daily Cafe Expenses
          </h3>
          <p className="text-xs text-[#7B7894]">
            Log supplies, ingredients, and daily purchases — automatically updates Dashboard Net Profit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[#5B95E0]" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3.5 py-2 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold text-[#1C1B29]"
          />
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
            className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Expense List */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <h4 className="font-display font-bold text-sm text-[#1C1B29]">
          Entries for {selectedDate} ({dayExpenses.length})
        </h4>

        {dayExpenses.length === 0 ? (
          <p className="text-sm text-[#7B7894] py-6 text-center">
            No expenses logged on {selectedDate}.
          </p>
        ) : (
          <div className="space-y-2">
            {dayExpenses.map((exp, idx) => (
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
                      {formatTime12h(exp.createdAt)} {exp.note ? `• ${exp.note}` : ''}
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

        {/* Total Today's Expense Footer */}
        <div className="mt-4 pt-4 border-t border-[#E9E8F8] flex items-center justify-between">
          <span className="font-display font-bold text-base text-[#1C1B29]">
            Total Expense ({selectedDate})
          </span>
          <span className="font-mono-num font-extrabold text-2xl text-[#E68A5C]">
            {formatCurrency(totalDayExpense)}
          </span>
        </div>
      </div>
    </div>
  );
};
