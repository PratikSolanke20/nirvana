import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Droplets,
  ExternalLink,
  Instagram,
  MapPin,
  Plus,
  RefreshCw,
  Star,
  Wifi,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import { REVIEW_TEMPLATES } from '../../data/initialMenu';
import { LoyaltyProfile, OrderRecord } from '../../types';
import { formatCurrency } from '../../utils/format';
import { LoyaltyCard } from './LoyaltyCard';
import { DeveloperFooter } from '../common/DeveloperFooter';

interface OrderSuccessViewProps {
  order: OrderRecord;
  loyalty: LoyaltyProfile;
  onOrderMore: () => void;
  onRequestWater: () => Promise<void>;
  onCallWaiter: () => Promise<void>;
}

export const OrderSuccessView: React.FC<OrderSuccessViewProps> = ({
  order,
  loyalty,
  onOrderMore,
  onRequestWater,
  onCallWaiter,
}) => {
  const totalSeconds = CAFE_CONFIG.orderPrepMinutes * 60;
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const elapsed = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 1000);
    return Math.max(0, totalSeconds - elapsed);
  });

  const [copiedWifi, setCopiedWifi] = useState(false);
  const [showWifiQr, setShowWifiQr] = useState(false);
  const [wifiQrDataUrl, setWifiQrDataUrl] = useState('');
  const [serviceToast, setServiceToast] = useState<string | null>(null);
  const [waterCooldown, setWaterCooldown] = useState(false);
  const [waiterCooldown, setWaiterCooldown] = useState(false);
  const [templateIdx, setTemplateIdx] = useState(() =>
    Math.floor(Math.random() * REVIEW_TEMPLATES.length)
  );

  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - new Date(order.createdAt).getTime()) / 1000);
      setSecondsLeft(Math.max(0, totalSeconds - elapsed));
    }, 1000);
    return () => clearInterval(timer);
  }, [order.createdAt, totalSeconds]);

  useEffect(() => {
    const wifiPayload = `WIFI:T:WPA;S:${CAFE_CONFIG.wifi.ssid};P:${CAFE_CONFIG.wifi.password};;`;
    QRCode.toDataURL(wifiPayload, { width: 220, margin: 1 }).then(setWifiQrDataUrl).catch(() => {});
  }, []);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const progressPct = Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100);

  const handleCopyWifi = async () => {
    try {
      await navigator.clipboard.writeText(CAFE_CONFIG.wifi.password);
      setCopiedWifi(true);
      setTimeout(() => setCopiedWifi(false), 2500);
    } catch {
      setCopiedWifi(true);
    }
  };

  const handleConnectWifi = () => {
    // Try opening standard WIFI QR/intent, and reveal QR + copied password for seamless cross-OS connection
    void handleCopyWifi();
    setShowWifiQr((prev) => !prev);
  };

  const triggerWater = async () => {
    if (waterCooldown) return;
    setWaterCooldown(true);
    await onRequestWater();
    setServiceToast('Water request sent to our team & kitchen!');
    setTimeout(() => setServiceToast(null), 3500);
    setTimeout(() => setWaterCooldown(false), 8000);
  };

  const triggerWaiter = async () => {
    if (waiterCooldown) return;
    setWaiterCooldown(true);
    await onCallWaiter();
    setServiceToast('Waiter has been notified for your table!');
    setTimeout(() => setServiceToast(null), 3500);
    setTimeout(() => setWaiterCooldown(false), 8000);
  };

  const currentReviewTemplate = REVIEW_TEMPLATES[templateIdx % REVIEW_TEMPLATES.length];

  return (
    <div className="max-w-2xl mx-auto px-4 pb-10 space-y-5">
      {/* Order Accepted Banner & 15-Min Countdown Timer */}
      <div className="glass-panel rounded-[32px] p-6 text-center relative overflow-hidden">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold mb-3">
          <CheckCircle2 className="h-4 w-4" />
          <span>Order Successfully Accepted • {order.billNo}</span>
        </div>

        <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#1C1B29]">
          Preparing Your Order for Table {String(order.tableNumber).padStart(2, '0')}
        </h2>
        <p className="text-sm text-[#4D4B63] mt-1">
          Sit back and relax, {order.customerName}. Freshly crafted in our kitchen!
        </p>

        {/* Attractive 15-Minute Countdown Timer */}
        <div className="mt-6 mx-auto max-w-xs rounded-3xl p-5 bg-gradient-to-br from-[#8DB9F0]/25 via-white to-[#F5B69E]/25 border border-white shadow-inner">
          <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider text-[#4D4B63] mb-1">
            <Clock className="h-3.5 w-3.5 text-[#5B95E0]" />
            <span>Estimated Serving Timer</span>
          </div>
          <div className="font-mono-num font-bold text-5xl tracking-tight text-[#1C1B29] my-2">
            {secondsLeft === 0 ? 'Ready!' : `${mins}:${secs}`}
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#E9E8F8] overflow-hidden mt-3">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] transition-all duration-1000"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
          <p className="text-[11px] text-[#7B7894] mt-2">
            {secondsLeft === 0
              ? 'Your order should be arriving right now!'
              : '15-minute freshness promise'}
          </p>
        </div>

        {/* Water & Call Waiter CTA Buttons */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={triggerWater}
            disabled={waterCooldown}
            className="py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#8DB9F0] to-[#6BA5EB] text-[#1C1B29] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer disabled:opacity-60"
          >
            <Droplets className="h-4 w-4" />
            <span>{waterCooldown ? 'Water Requested' : 'Request Water'}</span>
          </button>

          <button
            type="button"
            onClick={triggerWaiter}
            disabled={waiterCooldown}
            className="py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#F5B69E] to-[#EE9B7D] text-[#1C1B29] font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg hover:-translate-y-0.5 transition-all cursor-pointer disabled:opacity-60"
          >
            <BellRing className="h-4 w-4" />
            <span>{waiterCooldown ? 'Waiter Notified' : 'Call Waiter'}</span>
          </button>
        </div>

        {serviceToast && (
          <div className="mt-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-semibold text-emerald-800">
            {serviceToast}
          </div>
        )}
      </div>

      {/* Order Summary + Order More CTA */}
      <div className="glass-panel rounded-3xl p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#7B7894]">
            Order Summary ({order.diningType === 'dine-in' ? 'Dine-In' : 'Takeaway'})
          </p>
          <p className="text-sm font-semibold text-[#1C1B29] mt-0.5">
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
          </p>
          <p className="text-xs font-mono-num font-bold text-[#4D4B63] mt-1">
            Total Bill: {formatCurrency(order.grandTotal)}{' '}
            {order.isFreeLoyaltyOrder && '(10th Loyalty Order FREE!)'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOrderMore}
          className="shrink-0 px-4 py-2.5 rounded-full bg-[#1C1B29] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#34324A] transition-colors cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Items</span>
        </button>
      </div>

      {/* 10-Stamp Loyalty Card */}
      <LoyaltyCard
        customerName={loyalty.customerName}
        phone={loyalty.phone}
        stamps={loyalty.stamps}
        justClaimedFree={order.isFreeLoyaltyOrder}
      />

      {/* One-Click Wi-Fi Connectivity Card */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-[#8DB9F0]/30 text-[#1C1B29] flex items-center justify-center">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B7894]">
                Complimentary High-Speed Wi-Fi
              </p>
              <h4 className="font-display font-bold text-base text-[#1C1B29]">
                {CAFE_CONFIG.wifi.ssid}
              </h4>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
            Free Guest Access
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 rounded-2xl bg-white/90 border border-[#E9E8F8] px-4 py-2.5 flex items-center justify-between">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#7B7894] block">
                Password
              </span>
              <span className="font-mono-num font-bold text-sm text-[#1C1B29]">
                {CAFE_CONFIG.wifi.password}
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyWifi}
              className="px-3 py-1.5 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/40 text-xs font-bold text-[#1C1B29] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedWifi ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedWifi ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleConnectWifi}
            className="px-5 py-3 rounded-2xl bg-[#1C1B29] text-white text-xs font-bold inline-flex items-center justify-center gap-2 hover:bg-[#34324A] transition-colors cursor-pointer"
          >
            <Wifi className="h-4 w-4" />
            <span>{showWifiQr ? 'Hide Wi-Fi QR' : 'Connect to Wi-Fi'}</span>
          </button>
        </div>

        {showWifiQr && wifiQrDataUrl && (
          <div className="rounded-2xl bg-white p-4 border border-[#E9E8F8] flex flex-col sm:flex-row items-center gap-4">
            <img src={wifiQrDataUrl} alt="Cafe Nirvana Wi-Fi QR" className="h-28 w-28 rounded-xl" />
            <div className="text-xs text-[#4D4B63] space-y-1 text-center sm:text-left">
              <p className="font-bold text-[#1C1B29]">Instant Wi-Fi Scan</p>
              <p>
                Password <span className="font-mono-num font-bold">{CAFE_CONFIG.wifi.password}</span> is copied to your clipboard.
                Point your camera at this QR or paste the password in your Wi-Fi settings for{' '}
                <strong>{CAFE_CONFIG.wifi.ssid}</strong>.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Review Section with Switchable Templates + Google Maps Link */}
      <div className="glass-panel rounded-3xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-500">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
            ))}
          </div>
          <button
            type="button"
            onClick={() => setTemplateIdx((i) => (i + 1) % REVIEW_TEMPLATES.length)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7B7894] hover:text-[#1C1B29] cursor-pointer"
            title="Switch Review Prompt Template"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Next Prompt</span>
          </button>
        </div>

        <div>
          <h4 className="font-display font-bold text-lg text-[#1C1B29]">
            {currentReviewTemplate.headline}
          </h4>
          <p className="text-sm text-[#4D4B63] mt-1">{currentReviewTemplate.prompt}</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <a
            href={CAFE_CONFIG.googleReviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[200px] py-3 px-5 rounded-full bg-gradient-to-r from-[#8DB9F0] to-[#F5B69E] text-[#1C1B29] font-bold text-xs flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all"
          >
            <MapPin className="h-4 w-4" />
            <span>{currentReviewTemplate.ctaLabel}</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <a
            href={CAFE_CONFIG.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-5 rounded-full bg-white border border-[#E9E8F8] text-[#1C1B29] font-bold text-xs inline-flex items-center justify-center gap-2 hover:bg-[#E9E8F8]/60 transition-colors"
          >
            <Instagram className="h-4 w-4 text-[#E1306C]" />
            <span>{CAFE_CONFIG.instagramHandle}</span>
          </a>
        </div>
      </div>

      <DeveloperFooter compact />
    </div>
  );
};
