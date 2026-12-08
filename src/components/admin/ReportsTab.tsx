import React, { useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Calendar, ChevronDown, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { NirvanaState } from '../../services/dataStore';
import { formatCurrency, formatDisplayDate, getLocalDateKey } from '../../utils/format';

interface ReportsTabProps {
  state: NirvanaState;
}

type ReportFilterMode = 'today' | 'single' | 'range' | 'month' | 'year';

export const ReportsTab: React.FC<ReportsTabProps> = ({ state }) => {
  const todayKey = getLocalDateKey();
  const [filterMode, setFilterMode] = useState<ReportFilterMode>('today');
  const [singleDate, setSingleDate] = useState(todayKey);
  const [fromDate, setFromDate] = useState(todayKey);
  const [toDate, setToDate] = useState(todayKey);
  const [selectedMonth, setSelectedMonth] = useState(todayKey.slice(0, 7));
  const [selectedYear, setSelectedYear] = useState(todayKey.slice(0, 4));
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);

  const filteredOrders = useMemo(() => {
    return state.orders.filter((order) => {
      if (filterMode === 'today') return order.dateKey === todayKey;
      if (filterMode === 'single') return order.dateKey === singleDate;
      if (filterMode === 'range') {
        return order.dateKey >= fromDate && order.dateKey <= toDate;
      }
      if (filterMode === 'month') return order.dateKey.startsWith(selectedMonth);
      if (filterMode === 'year') return order.dateKey.startsWith(selectedYear);
      return true;
    });
  }, [state.orders, filterMode, todayKey, singleDate, fromDate, toDate, selectedMonth, selectedYear]);

  const rowsForExport = useMemo(() => {
    return filteredOrders.map((o, idx) => ({
      'Sr. No.': idx + 1,
      Date: formatDisplayDate(o.dateKey),
      'Bill No.': o.billNo,
      Table: `T-${String(o.tableNumber).padStart(2, '0')}`,
      'Customer Name': o.customerName,
      'Phone Number': o.customerPhone,
      'Ordered Dishes': o.items
        .map((it) => `${it.name}${it.selectedVariant ? ` (${it.selectedVariant})` : ''}`)
        .join(', '),
      Quantity: o.items.map((it) => it.quantity).join(', '),
      'Item Prices': o.items.map((it) => `Rs.${it.price}`).join(', '),
      'Total Bill (Rs.)': o.grandTotal,
      'Payment Method': o.paymentMethod || 'Pending',
    }));
  }, [filteredOrders]);

  const downloadCsv = () => {
    const headers = Object.keys(
      rowsForExport[0] || {
        'Sr. No.': '',
        Date: '',
        'Bill No.': '',
        Table: '',
        'Customer Name': '',
        'Phone Number': '',
        'Ordered Dishes': '',
        Quantity: '',
        'Item Prices': '',
        'Total Bill (Rs.)': '',
        'Payment Method': '',
      }
    );
    const csvLines = [
      headers.join(','),
      ...rowsForExport.map((row) =>
        headers
          .map((h) => `"${String((row as Record<string, unknown>)[h] ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Cafe-Nirvana-Report-${todayKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setDownloadMenuOpen(false);
  };

  const downloadExcel = () => {
    const ws = XLSX.utils.json_to_sheet(rowsForExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sales Report');
    XLSX.writeFile(wb, `Cafe-Nirvana-Report-${todayKey}.xlsx`);
    setDownloadMenuOpen(false);
  };

  const downloadPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(16);
    doc.text('Cafe Nirvana — Sales & Order Report', 14, 16);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')} | Records: ${filteredOrders.length}`, 14, 23);

    autoTable(doc, {
      startY: 28,
      head: [
        [
          'Sr.',
          'Date',
          'Table',
          'Customer',
          'Phone',
          'Dishes',
          'Qty',
          'Prices',
          'Total',
          'Payment',
        ],
      ],
      body: filteredOrders.map((o, idx) => [
        idx + 1,
        o.dateKey,
        `T-${o.tableNumber}`,
        o.customerName,
        o.customerPhone,
        o.items.map((it) => it.name).join(', '),
        o.items.map((it) => it.quantity).join(', '),
        o.items.map((it) => it.price).join(', '),
        `Rs. ${o.grandTotal}`,
        o.paymentMethod || 'Pending',
      ]),
      styles: { fontSize: 8 },
    });
    doc.save(`Cafe-Nirvana-Report-${todayKey}.pdf`);
    setDownloadMenuOpen(false);
  };

  const totalRevenue = filteredOrders.reduce((s, o) => s + o.grandTotal, 0);

  return (
    <div className="space-y-5">
      {/* Top Bar: Left Multi-mode Filter, Right Download Data Dropdown */}
      <div className="glass-panel rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-20">
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="h-4 w-4 text-[#5B95E0] mr-1" />
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'single', label: 'Single Date' },
              { id: 'range', label: 'Date Range' },
              { id: 'month', label: 'Month' },
              { id: 'year', label: 'Year' },
            ] as Array<{ id: ReportFilterMode; label: string }>
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setFilterMode(m.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                filterMode === m.id
                  ? 'bg-[#1C1B29] text-white'
                  : 'bg-white/85 text-[#4D4B63] hover:bg-white'
              }`}
            >
              {m.label}
            </button>
          ))}

          {filterMode === 'single' && (
            <input
              type="date"
              value={singleDate}
              onChange={(e) => setSingleDate(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold"
            />
          )}

          {filterMode === 'range' && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold"
              />
              <span className="text-xs font-bold text-[#7B7894]">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold"
              />
            </div>
          )}

          {filterMode === 'month' && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold"
            />
          )}

          {filterMode === 'year' && (
            <input
              type="number"
              min={2024}
              max={2035}
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-full bg-white border border-[#E9E8F8] text-xs font-bold"
            />
          )}
        </div>

        {/* Download Data Dropdown CTA */}
        <div className="relative self-end lg:self-auto">
          <button
            type="button"
            onClick={() => setDownloadMenuOpen((prev) => !prev)}
            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] text-xs font-extrabold inline-flex items-center gap-2 shadow-md cursor-pointer"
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

      {/* Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-2">
        <p className="text-xs font-bold text-[#4D4B63]">
          Showing {filteredOrders.length} Order Record{filteredOrders.length === 1 ? '' : 's'}
        </p>
        <p className="font-mono-num text-sm font-extrabold text-[#1C1B29]">
          Filtered Revenue: {formatCurrency(totalRevenue)}
        </p>
      </div>

      {/* Horizontal Detailed Report Table */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-white/70 border-b border-[#E9E8F8] text-[11px] font-extrabold uppercase tracking-wider text-[#4D4B63]">
                <th className="py-3.5 px-4">Sr.</th>
                <th className="py-3.5 px-4">Date</th>
                <th className="py-3.5 px-4">Customer Name</th>
                <th className="py-3.5 px-4">Phone</th>
                <th className="py-3.5 px-4">Ordered Dishes</th>
                <th className="py-3.5 px-4">Qty</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Total Bill</th>
                <th className="py-3.5 px-4">Payment Method</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E8F8] text-xs">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#7B7894]">
                    No report records match the selected period.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order, idx) => (
                  <tr key={order.id} className="hover:bg-white/50">
                    <td className="py-3 px-4 font-mono-num font-bold">{idx + 1}</td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#4D4B63]">
                      {formatDisplayDate(order.dateKey)}
                    </td>
                    <td className="py-3 px-4 font-bold text-[#1C1B29]">{order.customerName}</td>
                    <td className="py-3 px-4 font-mono-num text-[#4D4B63]">
                      {order.customerPhone}
                    </td>
                    <td className="py-3 px-4 max-w-[240px]">
                      {order.items.map((it) => it.name).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono-num">
                      {order.items.map((it) => it.quantity).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono-num">
                      {order.items.map((it) => `₹${it.price}`).join(', ')}
                    </td>
                    <td className="py-3 px-4 font-mono-num font-extrabold text-[#1C1B29]">
                      {formatCurrency(order.grandTotal)}
                    </td>
                    <td className="py-3 px-4">
                      {order.paymentMethod ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                          {order.paymentMethod}
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold">
                          Pending
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
