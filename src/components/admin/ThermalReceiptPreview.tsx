import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ReceiptPayload } from '../../services/printService';
import { NirvanaLogo } from '../common/NirvanaLogo';

interface ThermalReceiptPreviewProps {
  receipt: ReceiptPayload | null;
}

/**
 * 7.4cm (66mm safe printable) Thermal Receipt DOM used for manual browser print.
 * Uses official monochrome logo-print.png and large high-contrast Google Review QR.
 */
export const ThermalReceiptPreview: React.FC<ThermalReceiptPreviewProps> = ({ receipt }) => {
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    if (!receipt?.reviewQrUrl) return;
    QRCode.toDataURL(receipt.reviewQrUrl, {
      width: 220,
      margin: 3,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => {});
  }, [receipt?.reviewQrUrl]);

  if (!receipt) return null;

  return (
    <div
      id="thermal-print-area"
      className="hidden print:block text-black bg-white px-[1.5mm] py-1 font-mono-num text-[8.5px] leading-snug max-w-[66mm]"
    >
      <div className="text-center border-b border-dashed border-black pb-1.5 mb-1.5">
        <div className="flex justify-center mb-1">
          <NirvanaLogo size="sm" showText={false} monochrome />
        </div>
        <div className="font-bold text-[11px] tracking-wide">{receipt.cafeName}</div>
        <div className="text-[8px]">{receipt.tagline}</div>
        <div className="text-[8px] mt-0.5 break-words">{receipt.address}</div>
        <div className="text-[8px]">Phone: {receipt.phone}</div>
        <div className="text-[8px]">Instagram: {receipt.instagram}</div>
      </div>

      <div className="border-b border-dashed border-black pb-1 mb-1 text-[8px] space-y-0.5">
        <div className="flex justify-between gap-1">
          <span>Bill: {receipt.billNo}</span>
          <span>Date: {receipt.date}</span>
        </div>
        <div className="flex justify-between gap-1">
          <span>Tbl: {receipt.tableDisplay}</span>
          <span>Time: {receipt.time}</span>
        </div>
      </div>

      <div className="border-b border-dashed border-black pb-0.5 mb-1 text-[8px] font-bold flex justify-between">
        <span className="w-[42%]">ITEM</span>
        <span className="w-[12%] text-right">QTY</span>
        <span className="w-[20%] text-right">RATE</span>
        <span className="w-[26%] text-right">AMOUNT</span>
      </div>

      <div className="space-y-1.5 border-b border-dashed border-black pb-1.5 mb-1.5">
        {receipt.groups.map((grp, idx) => (
          <div key={idx}>
            <div className="font-bold text-[8px] mb-0.5 truncate">{grp.orderLabel}</div>
            {grp.items.map((it, iIdx) => (
              <div key={iIdx} className="flex justify-between text-[8px] items-start">
                <span className="w-[42%] pr-1 break-words">{it.name}</span>
                <span className="w-[12%] text-right">{it.qty}</span>
                <span className="w-[20%] text-right">{it.rate}</span>
                <span className="w-[26%] text-right">{it.amount.toFixed(2)}</span>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="space-y-0.5 text-[8px] border-b border-dashed border-black pb-1 mb-1">
        <div>Total Items: {receipt.totalItems}</div>
        <div className="flex justify-between">
          <span>Sub Total</span>
          <span>{receipt.subTotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between">
          <span>Takeaway Charge</span>
          <span>{receipt.takeawayCharge.toFixed(2)}</span>
        </div>
        {receipt.loyaltyDiscount > 0 && (
          <div className="flex justify-between">
            <span>Loyalty Free Order</span>
            <span>-{receipt.loyaltyDiscount.toFixed(2)}</span>
          </div>
        )}
      </div>

      <div className="flex justify-between font-bold text-[10px] border-b border-dashed border-black pb-1 mb-1">
        <span>GRAND TOTAL</span>
        <span>Rs. {receipt.grandTotal.toFixed(2)}</span>
      </div>

      <div className="text-[8px] border-b border-dashed border-black pb-1.5 mb-1.5">
        Paid by : {receipt.paymentMethod}
      </div>

      <div className="text-center space-y-1">
        <div className="text-[8.5px] font-bold">Loved it? Scan to review us on Google</div>
        {qrDataUrl && (
          <img
            src={qrDataUrl}
            alt="Google Review QR"
            className="mx-auto h-36 w-36"
            style={{ imageRendering: 'pixelated' }}
          />
        )}
        <div className="text-[8.5px] font-bold pt-0.5">Thank You for Your Order!</div>
        <div className="text-[8px]">VISIT AGAIN</div>
        <div className="text-[7.5px]">Tip: Rs 10 extra for Takeaway</div>
      </div>
    </div>
  );
};
