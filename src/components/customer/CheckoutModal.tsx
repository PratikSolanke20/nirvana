import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  ShoppingBag,
  Sparkles,
  User,
  Utensils,
} from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';
import { getLoyaltyForPhone } from '../../services/dataStore';
import { CartItem, DiningType } from '../../types';
import { formatCurrency } from '../../utils/format';
import { verifyCafeProximity } from '../../utils/geo';
import { LoyaltyCard } from './LoyaltyCard';

interface SavedGuestProfile {
  name: string;
  phone: string;
  lastUsedAt: string;
}

const SAVED_GUESTS_KEY = 'nirvana_saved_guests_v1';

function loadSavedGuests(): SavedGuestProfile[] {
  try {
    const raw = localStorage.getItem(SAVED_GUESTS_KEY);
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (g): g is SavedGuestProfile =>
        Boolean(g && typeof g.name === 'string' && typeof g.phone === 'string')
    );
  } catch {
    return [];
  }
}

function saveGuestProfile(name: string, phone: string): SavedGuestProfile[] {
  const cleanName = name.trim();
  const cleanPhone = phone.replace(/\D/g, '').slice(-10);
  if (!cleanName || cleanPhone.length !== 10) return loadSavedGuests();
  const existing = loadSavedGuests().filter((g) => g.phone !== cleanPhone);
  const next: SavedGuestProfile[] = [
    { name: cleanName, phone: cleanPhone, lastUsedAt: new Date().toISOString() },
    ...existing,
  ].slice(0, 3);
  localStorage.setItem(SAVED_GUESTS_KEY, JSON.stringify(next));
  return next;
}

interface CheckoutModalProps {
  isOpen: boolean;
  tableNumber: number;
  cart: CartItem[];
  onClose: () => void;
  onConfirmOrder: (details: {
    customerName: string;
    customerPhone: string;
    diningType: DiningType;
  }) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  tableNumber,
  cart,
  onClose,
  onConfirmOrder,
}) => {
  const [savedGuests, setSavedGuests] = useState<SavedGuestProfile[]>(() => loadSavedGuests());
  const [rememberDetails, setRememberDetails] = useState(true);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [diningType, setDiningType] = useState<DiningType>('dine-in');
  const [formError, setFormError] = useState('');
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [verifiedDistance, setVerifiedDistance] = useState<number | null>(null);

  if (!isOpen) return null;

  const cleanPhone = customerPhone.replace(/\D/g, '').slice(-10);
  const loyaltyProfile = cleanPhone.length === 10 ? getLoyaltyForPhone(cleanPhone) : null;
  const stamps = loyaltyProfile?.stamps || 0;
  const isFreeOrder = cleanPhone.length === 10 && stamps >= CAFE_CONFIG.loyaltyTargetStamps;

  const subTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const takeawayCharge = diningType === 'takeaway' ? CAFE_CONFIG.takeawayFee : 0;
  const rawTotal = subTotal + takeawayCharge;
  const finalTotal = rawTotal;

  const applySavedGuest = (guest: SavedGuestProfile) => {
    setCustomerName(guest.name);
    setCustomerPhone(guest.phone);
    setFormError('');
  };

  const handleNameChange = (val: string) => {
    setCustomerName(val);
    // If user tapped a saved name suggestion from native datalist/keyboard, auto-fill matching phone
    const matched = savedGuests.find(
      (g) => g.name.toLowerCase() === val.trim().toLowerCase()
    );
    if (matched && !customerPhone) {
      setCustomerPhone(matched.phone);
    }
  };

  const handlePhoneChange = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(-10);
    setCustomerPhone(digits);
    const matched = savedGuests.find((g) => g.phone === digits);
    if (matched && !customerName.trim()) {
      setCustomerName(matched.name);
    }
  };

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (customerName.trim().length < 2) {
      setFormError('Please enter your name.');
      return;
    }
    if (cleanPhone.length !== 10) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (rememberDetails) {
      setSavedGuests(saveGuestProfile(customerName, cleanPhone));
    }
    setFormError('');
    setStep(2);
  };

  const handleVerifyLocationAndSubmit = async () => {
    setGpsError('');
    setGpsLoading(true);
    const result = await verifyCafeProximity();
    setGpsLoading(false);

    if (!result.allowed) {
      setGpsError(
        result.errorMessage ||
          'Unable to confirm your location within 50m of Cafe Nirvana.'
      );
      return;
    }

    setVerifiedDistance(result.distanceMeters ?? 0);
    setTimeout(() => {
      onConfirmOrder({
        customerName: customerName.trim(),
        customerPhone: cleanPhone,
        diningType,
      });
    }, 450);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1C1B29]/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-lg rounded-t-[32px] sm:rounded-[32px] bg-[#F6F5FC] border border-white shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Top Progress Header */}
        <div className="px-6 pt-5 pb-4 bg-white/80 border-b border-[#E9E8F8] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B7894]">
              Table {String(tableNumber).padStart(2, '0')} • Step {step} of 3
            </p>
            <h3 className="font-display font-bold text-lg text-[#1C1B29]">
              {step === 1 && 'Your Details'}
              {step === 2 && 'Choose Dining Style'}
              {step === 3 && 'Confirm Your Location'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-full text-xs font-semibold text-[#4D4B63] bg-[#E9E8F8] hover:bg-[#8DB9F0]/30 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

        {/* Step Indicators */}
        <div className="px-6 pt-3 flex gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                s <= step
                  ? 'bg-gradient-to-r from-[#4A78D0] to-[#F5B69E]'
                  : 'bg-[#E9E8F8]'
              }`}
            />
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* STEP 1: Name & Phone + 1-Tap Returning Guest Autofill + Loyalty Preview */}
          {step === 1 && (
            <form onSubmit={handleStep1Next} autoComplete="on" className="space-y-4">
              {savedGuests.length > 0 && (
                <div className="rounded-2xl bg-gradient-to-r from-[#EBF3FE] to-[#FCEEE9] border border-white p-3 space-y-2 shadow-xs">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#313B66] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#4A78D0]" />
                    <span>Welcome Back! Tap to Autofill (Works on Any Table)</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedGuests.map((guest) => {
                      const isApplied =
                        customerName.trim().toLowerCase() === guest.name.toLowerCase() &&
                        cleanPhone === guest.phone;
                      return (
                        <button
                          key={guest.phone}
                          type="button"
                          onClick={() => applySavedGuest(guest)}
                          className={`px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-2 border transition-all cursor-pointer ${
                            isApplied
                              ? 'bg-[#313B66] text-white border-[#313B66] shadow-sm'
                              : 'bg-white text-[#1C1B29] border-[#D8E5FB] hover:border-[#4A78D0]'
                          }`}
                        >
                          <User className="h-3.5 w-3.5 shrink-0" />
                          <span>{guest.name}</span>
                          <span className="font-mono-num opacity-80">{guest.phone}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="nirvana-guest-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#4D4B63] mb-1.5"
                >
                  Your Name
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-[#7B7894] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="nirvana-guest-name"
                    name="name"
                    type="text"
                    autoComplete="name"
                    list="nirvana-guest-names"
                    value={customerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-[#E9E8F8] focus:border-[#4A78D0] focus:outline-none text-sm font-medium text-[#1C1B29]"
                    required
                  />
                  <datalist id="nirvana-guest-names">
                    {savedGuests.map((g) => (
                      <option key={g.phone} value={g.name}>
                        {g.phone}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label
                  htmlFor="nirvana-guest-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#4D4B63] mb-1.5"
                >
                  Phone Number (For Loyalty Stamps)
                </label>
                <div className="relative">
                  <Phone className="h-4 w-4 text-[#7B7894] absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    id="nirvana-guest-phone"
                    name="tel"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel"
                    list="nirvana-guest-phones"
                    maxLength={13}
                    value={customerPhone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="w-full pl-11 pr-4 py-3.5 rounded-2xl bg-white border border-[#E9E8F8] focus:border-[#4A78D0] focus:outline-none text-sm font-mono-num font-medium text-[#1C1B29]"
                    required
                  />
                  <datalist id="nirvana-guest-phones">
                    {savedGuests.map((g) => (
                      <option key={g.phone} value={g.phone}>
                        {g.name}
                      </option>
                    ))}
                  </datalist>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#4D4B63] font-medium cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberDetails}
                  onChange={(e) => setRememberDetails(e.target.checked)}
                  className="rounded accent-[#4A78D0]"
                />
                <span>Save my name &amp; number on this device for 1-tap next visit</span>
              </label>

              {cleanPhone.length === 10 && (
                <LoyaltyCard
                  customerName={customerName || loyaltyProfile?.customerName}
                  phone={cleanPhone}
                  stamps={stamps}
                />
              )}

              {formError && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                  {formError}
                </p>
              )}

              <button
                type="submit"
                className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer"
              >
                <span>Next</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* STEP 2: Dine-In vs Takeaway Rounded Square Badges */}
          {step === 2 && (
            <div className="space-y-5">
              <p className="text-sm text-[#4D4B63]">
                How would you like to enjoy your order?
              </p>

              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setDiningType('dine-in')}
                  className={`aspect-square rounded-[28px] p-5 flex flex-col items-center justify-center text-center gap-3 border-2 transition-all cursor-pointer ${
                    diningType === 'dine-in'
                      ? 'bg-gradient-to-br from-[#8DB9F0]/30 to-white border-[#8DB9F0] shadow-lg scale-[1.02]'
                      : 'bg-white/85 border-white hover:border-[#8DB9F0]/50'
                  }`}
                >
                  <div
                    className={`h-14 w-14 rounded-2xl flex items-center justify-center ${
                      diningType === 'dine-in'
                        ? 'bg-[#4A78D0] text-white shadow-md'
                        : 'bg-[#E9E8F8] text-[#4D4B63]'
                    }`}
                  >
                    <Utensils className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-base text-[#1C1B29]">Dine-In</p>
                    <p className="text-xs text-[#7B7894] mt-0.5">Serve at Table {tableNumber}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">
                    No Extra Fee
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setDiningType('takeaway')}
                  className={`aspect-square rounded-[28px] p-5 flex flex-col items-center justify-center text-center gap-3 border-2 transition-all cursor-pointer ${
                    diningType === 'takeaway'
                      ? 'bg-gradient-to-br from-[#F5B69E]/35 to-white border-[#F5B69E] shadow-lg scale-[1.02]'
                      : 'bg-white/85 border-white hover:border-[#F5B69E]/50'
                  }`}
                >
                  <div
                    className={`h-14 w-14 rounded-2xl flex items-center justify-center ${
                      diningType === 'takeaway'
                        ? 'bg-[#E07A4D] text-white shadow-md'
                        : 'bg-[#E9E8F8] text-[#4D4B63]'
                    }`}
                  >
                    <ShoppingBag className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-display font-bold text-base text-[#1C1B29]">Takeaway</p>
                    <p className="text-xs text-[#7B7894] mt-0.5">Packed Fresh Parcel</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                    +₹{CAFE_CONFIG.takeawayFee} Packing
                  </span>
                </button>
              </div>

              <div className="rounded-2xl bg-white/90 border border-[#E9E8F8] p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#4D4B63]">
                  <span>Items Subtotal ({cart.reduce((a, b) => a + b.quantity, 0)})</span>
                  <span className="font-mono-num font-semibold">{formatCurrency(subTotal)}</span>
                </div>
                {takeawayCharge > 0 && (
                  <div className="flex justify-between text-[#4D4B63]">
                    <span>Takeaway Parcel Charge</span>
                    <span className="font-mono-num font-semibold">{formatCurrency(takeawayCharge)}</span>
                  </div>
                )}
                {isFreeOrder && (
                  <div className="flex items-center justify-between text-amber-700 font-bold bg-amber-50 rounded-xl px-2.5 py-1.5 border border-amber-200">
                    <span>🎁 10th Order Loyalty Gift</span>
                    <span>Mystery Gift Inside!</span>
                  </div>
                )}
                <div className="pt-2 border-t border-[#E9E8F8] flex justify-between font-display font-bold text-base text-[#1C1B29]">
                  <span>Total Payable</span>
                  <span className="font-mono-num">{formatCurrency(finalTotal)}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] text-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-1 py-3.5 px-6 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Confirm Your Location (50m GPS check) */}
          {step === 3 && (
            <div className="space-y-5 text-center">
              <div className="mx-auto h-16 w-16 rounded-3xl bg-gradient-to-br from-[#8DB9F0]/35 to-[#F5B69E]/35 flex items-center justify-center border border-white shadow-md">
                {verifiedDistance !== null ? (
                  <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                ) : (
                  <MapPin className="h-8 w-8 text-[#1C1B29]" />
                )}
              </div>

              <div>
                <h4 className="font-display font-bold text-lg text-[#1C1B29]">
                  {verifiedDistance !== null
                    ? 'Location Verified! Placing Order...'
                    : 'Verify You Are Inside Cafe Nirvana'}
                </h4>
                <p className="text-sm text-[#4D4B63] mt-1.5 max-w-sm mx-auto">
                  To prevent unauthorized remote table orders, we verify that your device is within{' '}
                  <strong className="text-[#1C1B29]">{CAFE_CONFIG.gps.maxDistanceMeters} meters</strong> of Cafe Nirvana, Dharashiv.
                </p>
              </div>

              {verifiedDistance !== null && (
                <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-semibold text-emerald-800">
                  GPS confirmed ({verifiedDistance}m from Cafe Nirvana). Sending your order to the kitchen now!
                </div>
              )}

              {gpsError && (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 text-left flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="text-xs text-rose-800 space-y-1">
                    <p className="font-bold">Location Verification Required</p>
                    <p>{gpsError}</p>
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={gpsLoading}
                  className="px-5 py-3.5 rounded-full bg-white border border-[#E9E8F8] text-[#4D4B63] text-sm font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={handleVerifyLocationAndSubmit}
                  disabled={gpsLoading || verifiedDistance !== null}
                  className="flex-1 py-3.5 px-6 rounded-full bg-gradient-to-r from-[#4A78D0] to-[#6596EB] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all cursor-pointer disabled:opacity-70"
                >
                  {gpsLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Checking GPS...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="h-4 w-4" />
                      <span>Confirm Location &amp; Place Order</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
