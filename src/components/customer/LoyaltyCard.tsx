import React from 'react';
import { Award, Gift, Sparkles } from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';

interface LoyaltyCardProps {
  customerName?: string;
  phone?: string;
  stamps: number; // 0-9
  justClaimedFree?: boolean;
}

export const LoyaltyCard: React.FC<LoyaltyCardProps> = ({
  customerName,
  phone,
  stamps,
  justClaimedFree = false,
}) => {
  const totalSlots = CAFE_CONFIG.loyaltyTotalSlots;
  const target = CAFE_CONFIG.loyaltyTargetStamps;
  const isNextFree = stamps >= target;

  return (
    <div className="relative overflow-hidden rounded-3xl p-5 bg-gradient-to-br from-[#8DB9F0]/35 via-[#E9E8F8]/90 to-[#F5B69E]/40 border border-white/90 shadow-lg">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/80 text-[11px] font-bold uppercase tracking-wider text-[#1C1B29] mb-1.5">
            <Award className="h-3.5 w-3.5 text-[#E68A5C]" />
            <span>Nirvana Loyalty Card</span>
          </div>
          <h4 className="font-display font-bold text-base text-[#1C1B29]">
            {customerName ? `${customerName}'s Rewards` : '10-Stamp Reward Card'}
          </h4>
          {phone && (
            <p className="text-xs text-[#4D4B63] font-mono-num">
              Linked to +91 {phone}
            </p>
          )}
        </div>

        <div className="text-right">
          {justClaimedFree ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-500 text-white text-xs font-bold shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Surprise Gift Unlocked!
            </span>
          ) : isNextFree ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F5B69E] to-[#E68A5C] text-white text-xs font-bold shadow-sm animate-pulse-soft">
              <Gift className="h-3.5 w-3.5" />
              10th Order Surprise Ready!
            </span>
          ) : (
            <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/85 text-xs font-bold text-[#1C1B29] font-mono-num">
              {stamps}/{totalSlots} Stamps
            </span>
          )}
        </div>
      </div>

      {/* 10 Stamp Grid */}
      <div className="grid grid-cols-5 gap-2.5">
        {Array.from({ length: totalSlots }).map((_, idx) => {
          const slotNumber = idx + 1;
          const isFreeSlot = slotNumber === totalSlots;
          const isFilled = justClaimedFree ? true : idx < stamps;

          return (
            <div
              key={slotNumber}
              className={`h-11 rounded-2xl flex flex-col items-center justify-center border transition-all ${
                isFreeSlot
                  ? isFilled || isNextFree
                    ? 'bg-gradient-to-br from-[#F5B69E] to-[#E68A5C] border-white text-white shadow-md'
                    : 'bg-white/60 border-dashed border-[#E68A5C] text-[#E68A5C]'
                  : isFilled
                  ? 'bg-gradient-to-br from-[#8DB9F0] to-[#5B95E0] border-white text-white shadow-sm'
                  : 'bg-white/60 border-white/80 text-[#7B7894]'
              }`}
            >
              {isFreeSlot ? (
                <>
                  <Gift className="h-4 w-4" />
                  <span className="text-[8px] font-bold uppercase tracking-tight">GIFT</span>
                </>
              ) : (
                <span className="text-xs font-mono-num font-bold">
                  {isFilled ? '✓' : slotNumber}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-[#4D4B63]">
        {justClaimedFree
          ? 'Congratulations! You unlocked a FREE Thick Cold Coffee (₹49) on your 10th order! Your loyalty card starts fresh from Stamp #1 on your next visit.'
          : isNextFree
          ? 'All 9 stamps collected! Place this 10th order now to reveal your Mystery Surprise Gift!'
          : `Collect ${target - stamps} more order stamp${target - stamps === 1 ? '' : 's'} to unlock a surprise gift on your 10th order!`}
      </p>
    </div>
  );
};
