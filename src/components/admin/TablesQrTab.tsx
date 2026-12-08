import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { Download, Edit3, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import {
  addTableInStore,
  deleteTableFromStore,
  NirvanaState,
  updateTableInStore,
} from '../../services/dataStore';
import { TableItem } from '../../types';
import { generateSecureTableToken } from '../../utils/format';

interface TablesQrTabProps {
  state: NirvanaState;
  onRefreshState: () => void;
}

export const TablesQrTab: React.FC<TablesQrTabProps> = ({ state, onRefreshState }) => {
  const [qrImages, setQrImages] = useState<Record<string, string>>({});
  const [editingTable, setEditingTable] = useState<TableItem | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newNumber, setNewNumber] = useState<number>(() => {
    const maxNum = state.tables.reduce((m, t) => Math.max(m, t.tableNumber), 0);
    return maxNum + 1;
  });
  const [newLabel, setNewLabel] = useState('');
  const [newCapacity, setNewCapacity] = useState(4);

  const getTableUrl = (token: string) => `${window.location.origin}/?t=${token}`;

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const table of state.tables) {
        try {
          next[table.id] = await QRCode.toDataURL(getTableUrl(table.qrToken), {
            width: 320,
            margin: 2,
            color: { dark: '#1C1B29', light: '#FFFFFF' },
          });
        } catch {
          // ignore
        }
      }
      if (active) setQrImages(next);
    };
    void generateAll();
    return () => {
      active = false;
    };
  }, [state.tables]);

  /**
   * Renders a styled printable QR card onto an offscreen Canvas for PNG / JPG / PDF export.
   */
  const createBrandedQrCanvas = async (table: TableItem): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 920;
    const ctx = canvas.getContext('2d')!;

    // Soft Lavender -> Powder Blue -> Sunset Peach gradient backdrop
    const grad = ctx.createLinearGradient(0, 0, 720, 920);
    grad.addColorStop(0, '#E9E8F8');
    grad.addColorStop(0.5, '#DCEBFB');
    grad.addColorStop(1, '#FBE2D7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 720, 920);

    // Inner white rounded card
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(50, 50, 620, 820, 44);
    ctx.fill();

    // Draw official logo if loaded
    try {
      const logoImg = new Image();
      logoImg.src = '/images/assets/logo.png';
      await new Promise<void>((res, rej) => {
        logoImg.onload = () => res();
        logoImg.onerror = () => rej();
      });
      const ratio = logoImg.width / Math.max(1, logoImg.height);
      const drawH = 56;
      const drawW = drawH * ratio;
      ctx.drawImage(logoImg, 360 - drawW / 2, 76, drawW, drawH);
    } catch {
      ctx.fillStyle = '#1C1B29';
      ctx.textAlign = 'center';
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText('CAFE NIRVANA', 360, 128);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#E07A4D';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(CAFE_CONFIG.tagline.toUpperCase(), 360, 168);

    ctx.fillStyle = '#8DB9F0';
    ctx.beginPath();
    ctx.roundRect(210, 200, 300, 56, 28);
    ctx.fill();

    ctx.fillStyle = '#1C1B29';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(table.label.toUpperCase(), 360, 238);

    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, getTableUrl(table.qrToken), {
      width: 440,
      margin: 2,
      color: { dark: '#1C1B29', light: '#FFFFFF' },
    });
    ctx.drawImage(qrCanvas, 140, 285, 440, 440);

    ctx.fillStyle = '#1C1B29';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('Scan to Order Right From Your Seat', 360, 775);

    ctx.fillStyle = '#7B7894';
    ctx.font = '18px sans-serif';
    ctx.fillText(`${CAFE_CONFIG.address} • ${CAFE_CONFIG.instagramHandle}`, 360, 820);

    return canvas;
  };

  const downloadQrImage = async (table: TableItem, format: 'png' | 'jpeg') => {
    const canvas = await createBrandedQrCanvas(table);
    const dataUrl = canvas.toDataURL(`image/${format}`, 0.95);
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `Cafe-Nirvana-${table.label.replace(/\s+/g, '-')}.${format === 'jpeg' ? 'jpg' : 'png'}`;
    link.click();
  };

  const downloadQrPdf = async (table: TableItem) => {
    const canvas = await createBrandedQrCanvas(table);
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
    pdf.addImage(imgData, 'PNG', 10, 10, 128, 164);
    pdf.save(`Cafe-Nirvana-${table.label.replace(/\s+/g, '-')}.pdf`);
  };

  const handleAddTable = (e: React.FormEvent) => {
    e.preventDefault();
    addTableInStore(newNumber, newLabel || `Table ${String(newNumber).padStart(2, '0')}`, newCapacity);
    onRefreshState();
    setIsAdding(false);
    setNewNumber((n) => n + 1);
    setNewLabel('');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTable) return;
    updateTableInStore(editingTable.id, {
      tableNumber: editingTable.tableNumber,
      label: editingTable.label,
      capacity: editingTable.capacity,
      qrToken: editingTable.qrToken,
    });
    onRefreshState();
    setEditingTable(null);
  };

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-lg text-[#1C1B29]">
            Tables &amp; Tamper-Proof QR Codes ({state.tables.length} Tables)
          </h3>
          <p className="text-xs text-[#7B7894]">
            Each QR uses an encrypted non-guessable token so guests cannot switch tables by editing the URL
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="px-4 py-2.5 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Add Table</span>
        </button>
      </div>

      {/* Table QR Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {state.tables.map((table) => (
          <div
            key={table.id}
            className="glass-panel rounded-[28px] p-4 flex flex-col items-center text-center gap-3"
          >
            <div className="w-full flex items-center justify-between">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  table.status === 'occupied'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {table.status}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEditingTable(table)}
                  className="p-1.5 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/40 text-[#1C1B29] cursor-pointer"
                  title="Edit Table"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteTableFromStore(table.id);
                    onRefreshState();
                  }}
                  className="p-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer"
                  title="Delete Table"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div>
              <h4 className="font-display font-extrabold text-base text-[#1C1B29]">
                {table.label}
              </h4>
              <p className="text-[11px] text-[#7B7894]">Seats: {table.capacity}</p>
            </div>

            <div className="p-2.5 rounded-2xl bg-white border border-[#E9E8F8] shadow-sm">
              {qrImages[table.id] ? (
                <img src={qrImages[table.id]} alt={table.label} className="h-36 w-36" />
              ) : (
                <div className="h-36 w-36 flex items-center justify-center text-xs text-[#7B7894]">
                  Generating...
                </div>
              )}
            </div>

            <p className="text-[10px] font-mono-num text-[#7B7894] truncate max-w-full px-2">
              Token: {table.qrToken}
            </p>

            {/* Download PNG / JPG / PDF */}
            <div className="w-full grid grid-cols-3 gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => downloadQrImage(table, 'png')}
                className="py-1.5 rounded-xl bg-white hover:bg-[#8DB9F0]/25 border border-[#E9E8F8] text-[11px] font-bold text-[#1C1B29] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="h-3 w-3" /> PNG
              </button>
              <button
                type="button"
                onClick={() => downloadQrImage(table, 'jpeg')}
                className="py-1.5 rounded-xl bg-white hover:bg-[#8DB9F0]/25 border border-[#E9E8F8] text-[11px] font-bold text-[#1C1B29] inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="h-3 w-3" /> JPG
              </button>
              <button
                type="button"
                onClick={() => downloadQrPdf(table)}
                className="py-1.5 rounded-xl bg-[#1C1B29] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="h-3 w-3" /> PDF
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Table Modal */}
      {isAdding && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleAddTable}
            className="w-full max-w-sm rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display font-extrabold text-lg text-[#1C1B29]">Add New Table</h4>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="p-1.5 rounded-full bg-[#E9E8F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Table Number
              </label>
              <input
                type="number"
                min={1}
                value={newNumber}
                onChange={(e) => setNewNumber(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num font-bold"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Display Label
              </label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder={`Table ${String(newNumber).padStart(2, '0')}`}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-medium"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Seating Capacity
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={newCapacity}
                onChange={(e) => setNewCapacity(Number(e.target.value))}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num"
              />
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#1C1B29] text-white text-xs font-bold cursor-pointer"
            >
              Create Table &amp; Generate QR
            </button>
          </form>
        </div>
      )}

      {/* Edit Table Modal */}
      {editingTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-sm rounded-[30px] bg-[#F6F5FC] border border-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-display font-extrabold text-lg text-[#1C1B29]">
                Edit {editingTable.label}
              </h4>
              <button
                type="button"
                onClick={() => setEditingTable(null)}
                className="p-1.5 rounded-full bg-[#E9E8F8]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Table Number
              </label>
              <input
                type="number"
                min={1}
                value={editingTable.tableNumber}
                onChange={(e) =>
                  setEditingTable({ ...editingTable, tableNumber: Number(e.target.value) })
                }
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-mono-num font-bold"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                Display Label
              </label>
              <input
                type="text"
                value={editingTable.label}
                onChange={(e) => setEditingTable({ ...editingTable, label: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#E9E8F8] text-sm font-medium"
              />
            </div>
            <div>
              <label className="text-[11px] font-bold uppercase text-[#7B7894] block mb-1">
                QR Security Token
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editingTable.qrToken}
                  readOnly
                  className="flex-1 px-3 py-2 rounded-2xl bg-white/70 border border-[#E9E8F8] text-xs font-mono-num text-[#7B7894]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setEditingTable({ ...editingTable, qrToken: generateSecureTableToken() })
                  }
                  className="px-3 py-2 rounded-2xl bg-[#E9E8F8] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Rotate
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#1C1B29] text-white text-xs font-bold cursor-pointer"
            >
              Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
