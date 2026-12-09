import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Code2, Linkedin, MessageCircle, X } from 'lucide-react';
import { CAFE_CONFIG } from '../../config/cafeConfig';

interface DeveloperWatermarkProps {
  /** Raises the watermark neatly above the sticky Place Order bar when items are in cart */
  hasBottomCartBar?: boolean;
}

export const DeveloperWatermark: React.FC<DeveloperWatermarkProps> = ({
  hasBottomCartBar = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen]);

  return (
    <div
      ref={containerRef}
      className={`fixed right-3 sm:right-5 z-40 flex flex-col items-end transition-all duration-300 ease-out ${
        hasBottomCartBar ? 'bottom-[86px] sm:bottom-[90px]' : 'bottom-4'
      }`}
    >
      {/* Compact Bottom-Right Rounded Popover Card (never fills the screen) */}
      {isOpen && (
        <div className="mb-2.5 w-[272px] rounded-[24px] bg-white/95 backdrop-blur-2xl border border-white shadow-[0_22px_50px_-12px_rgba(49,59,102,0.34)] p-4 relative overflow-hidden">
          {/* Subtle theme ambient highlights */}
          <div className="pointer-events-none absolute -top-10 -left-10 h-24 w-24 rounded-full bg-[#8DB9F0]/30 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-24 w-24 rounded-full bg-[#F5B69E]/35 blur-2xl" />

          <div className="relative z-10 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-[#4A78D0] to-[#6596EB] text-white flex items-center justify-center shadow-sm shrink-0">
                  <Code2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#7B7894]">
                    Developed By
                  </p>
                  <h4 className="font-display font-extrabold text-sm text-[#1C1B29] leading-tight">
                    {CAFE_CONFIG.developer.name}
                  </h4>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1 rounded-full bg-[#E9E8F8] hover:bg-[#8DB9F0]/30 text-[#4D4B63] cursor-pointer transition-colors"
                aria-label="Close developer card"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#E9E8F8] to-[#FCEEE9] border border-white text-[11px] font-bold text-[#313B66]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4A78D0]" />
              <span>Full-Stack App Developer</span>
            </div>

            {/* Compact WhatsApp & LinkedIn Icon CTA Pills (raw phone & URL hidden) */}
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <a
                href={CAFE_CONFIG.developer.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp Pratik Solanke"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-[11px] font-bold text-white bg-gradient-to-r from-[#1FA952] to-[#128C7E] shadow-[0_8px_18px_-6px_rgba(31,169,82,0.55)] hover:-translate-y-0.5 transition-all"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span>WhatsApp</span>
                <ArrowUpRight className="h-3 w-3 opacity-80" />
              </a>

              <a
                href={CAFE_CONFIG.developer.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="LinkedIn Pratik Solanke"
                className="group relative overflow-hidden inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-full text-[11px] font-bold text-white bg-gradient-to-r from-[#0A66C2] to-[#2B82DC] shadow-[0_8px_18px_-6px_rgba(10,102,194,0.5)] hover:-translate-y-0.5 transition-all"
              >
                <span className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                <Linkedin className="h-3.5 w-3.5 shrink-0" />
                <span>LinkedIn</span>
                <ArrowUpRight className="h-3 w-3 opacity-80" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Sleek Fixed Bottom-Right Watermark Pill */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className={`group inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] font-extrabold tracking-wide border transition-all duration-200 cursor-pointer ${
          isOpen
            ? 'bg-[#313B66] text-white border-[#313B66] shadow-[0_12px_28px_-8px_rgba(49,59,102,0.55)]'
            : 'bg-white/88 hover:bg-white text-[#262E52] border-white/95 backdrop-blur-xl shadow-[0_10px_26px_-8px_rgba(49,59,102,0.24)] hover:shadow-[0_14px_30px_-8px_rgba(74,120,208,0.4)] hover:-translate-y-0.5'
        }`}
      >
        <span
          className={`h-5 w-5 rounded-full flex items-center justify-center transition-colors ${
            isOpen
              ? 'bg-white/20 text-[#F5B69E]'
              : 'bg-gradient-to-br from-[#8DB9F0]/45 to-[#F5B69E]/45 text-[#313B66]'
          }`}
        >
          <Code2 className="h-3 w-3" />
        </span>
        <span>Developer</span>
      </button>
    </div>
  );
};
